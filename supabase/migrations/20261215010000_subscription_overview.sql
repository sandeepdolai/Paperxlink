-- Only privileged fulfillment may write these rows. Browser reads take no
-- account ID, and no provider keys or payment method details are exposed.
create table paperstish_private.account_subscription (
 owner_id uuid primary key references auth.users on delete cascade,
 plan text not null check (plan in ('Starter','Plus','Studio')),
 status text not null check (status in ('active','ending','ended','past_due')),
 period_end timestamptz not null,
 verified_at timestamptz not null default now()
);
create table paperstish_private.account_payment (
 provider_payment_id text primary key,
 owner_id uuid not null references auth.users on delete cascade,
 paid_at timestamptz not null,
 amount_paise bigint not null check(amount_paise between 0 and 9007199254740991),
 status text not null check (status in ('paid','refunded','pending','failed'))
);
create index account_payment_recent on paperstish_private.account_payment(owner_id,paid_at desc);
alter table paperstish_private.account_subscription enable row level security;
alter table paperstish_private.account_payment enable row level security;
revoke all on paperstish_private.account_subscription,paperstish_private.account_payment from public,anon,authenticated;

create function paperstish_private.billing_overview() returns jsonb
 language plpgsql security definer stable set search_path='' as $$
declare
 owner_key uuid := auth.uid();
 rec paperstish_private.account_subscription%rowtype;
 history jsonb;
begin
 if owner_key is null then raise exception 'Sign in required' using errcode='42501'; end if;
 select * into rec from paperstish_private.account_subscription where owner_id=owner_key;
 if rec.status='ending' and rec.period_end<=now() then rec.status:='ended'; end if;
 if rec.status='active' and rec.period_end<=now() then rec.status:='unconfirmed'; end if;
 select coalesce(jsonb_agg(to_jsonb(p) order by paid_at desc),'[]'::jsonb) into history
 from (select paid_at,amount_paise,status from paperstish_private.account_payment
       where owner_id=owner_key order by paid_at desc limit 25) p;
 return jsonb_build_object(
  'plan',case when rec.status in ('active','ending') then rec.plan
              when rec.status in ('unconfirmed','past_due') then null else 'Free' end,
  'status',coalesce(rec.status,'free'),'period_end',rec.period_end,
  'verified_at',rec.verified_at,'payments',history);
end $$;
create function public.billing_overview() returns jsonb
 language sql stable security invoker set search_path='' as $$
 select paperstish_private.billing_overview()
$$;
revoke all on function paperstish_private.billing_overview(),public.billing_overview() from public,anon;
grant usage on schema paperstish_private to authenticated;
grant execute on function paperstish_private.billing_overview(),public.billing_overview() to authenticated;

-- Avoid taking over an existing published page on upgrade.
do $route$ begin
 lock table paperstish_private.username_claims in share row exclusive mode;
 if exists(select 1 from paperstish_private.username_claims where username='subscription') then
   raise exception 'Subscription path already claimed';
 end if;
create or replace function paperstish_private.username_valid(p_name text) returns boolean
language sql immutable set search_path = '' as $$
    select coalesce(p_name ~ '^[a-z0-9_-]{3,30}$' and p_name not in
        ('admin','api','app','assets','auth','callback','dashboard','editor','help','home','index','login','logout','my-page','pricing','privacy','profile','profile-editor','register','resources','settings','signin','signup','static','subscription','support','terms','www'), false)
$$;
end $route$;

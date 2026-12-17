-- Integration test: all fixtures are rolled back, even after a successful run.
do $test$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid();
  p uuid := gen_random_uuid(); q uuid := gen_random_uuid();
  n text := 'qa-'||substr(replace(gen_random_uuid()::text,'-',''),1,20);
  m text := 'qa-'||substr(replace(gen_random_uuid()::text,'-',''),1,20);
  d jsonb := '{"schema":1,"dashboard":{"links":[]},"editor":{"links":[]}}';
  named jsonb; upper_named jsonb; renamed jsonb;
begin
  begin
    insert into auth.users(id) values(a),(b);
    named := jsonb_set(jsonb_set(d,'{dashboard,username}',to_jsonb(n)),'{editor,set}',jsonb_build_object('slug',n));
    upper_named := jsonb_set(jsonb_set(d,'{dashboard,username}',to_jsonb(upper(n))),'{editor,set}',jsonb_build_object('slug',upper(n)));
    renamed := jsonb_set(jsonb_set(d,'{dashboard,username}',to_jsonb(m)),'{editor,set}',jsonb_build_object('slug',m));
    insert into public.profile_drafts(owner_id,revision,document) values(a,1,named);
    perform set_config('request.jwt.claim.sub',a::text,true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',a::text,'role','authenticated')::text,true);
    if public.username_available(upper(n)) is distinct from false then raise exception 'Claimed username available'; end if;
    if public.username_available(m) is distinct from true then raise exception 'Free username unavailable'; end if;
    if public.username_available('admin') is distinct from false then raise exception 'Reserved username available'; end if;
    begin
      insert into public.additional_profile_drafts(profile_id,owner_id,label,document) values(p,b,'Test',upper_named);
      raise exception 'Cross-account duplicate allowed';
    exception when sqlstate 'PT422' then null; end;
    begin
      insert into public.additional_profile_drafts(profile_id,owner_id,label,document) values(p,a,'Test',named);
      raise exception 'Same-account different-profile duplicate allowed';
    exception when sqlstate 'PT422' then null; end;
    update public.profile_drafts set document=d where owner_id=a;
    if public.username_available(n) is distinct from false then raise exception 'Cleared username released'; end if;
    insert into public.additional_profile_drafts(profile_id,owner_id,label,document) values(p,b,'Test',renamed);
    delete from public.additional_profile_drafts where profile_id=p;
    if public.username_available(m) is distinct from false then raise exception 'Deleted profile released its username'; end if;
    begin
      insert into public.additional_profile_drafts(profile_id,owner_id,label,document) values(q,a,'Test',renamed);
      raise exception 'Deleted username reused';
    exception when sqlstate 'PT422' then null; end;
    update public.profile_drafts set document=upper_named where owner_id=a;
    if not exists(select 1 from paperstish_private.username_claims where username=n and owner_id=a and profile_id is null) then raise exception 'Original owner could not reuse own claim'; end if;
    if exists(select 1 from paperstish_private.username_claims where username=upper(n)) then raise exception 'Case normalization failed'; end if;
    raise exception 'successful test rollback' using errcode='P9999';
  exception when sqlstate 'P9999' then
    raise notice 'Username reservation integration checks passed; fixtures rolled back.';
  end;
end;
$test$;
select 'username reservation checks passed' as result;

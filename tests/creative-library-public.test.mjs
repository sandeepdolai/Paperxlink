import test from 'node:test';
import assert from 'node:assert/strict';
import {approvedLibraryUrls} from '../workers/public-profile.js';
test('public library URLs use only canonical approved Cloudinary URLs',()=>{
 const u='https://res.cloudinary.com/cmtfrr9s/image/upload/v1/flower.png';
 assert.deepEqual(approvedLibraryUrls({library_urls:[u,u,'https://evil.example/flower.png',u+'?x=1','https://res.cloudinary.com/other/image/upload/v1/flower.png',null]}),[u]);
 assert.deepEqual(approvedLibraryUrls({}),[]);
});

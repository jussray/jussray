import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tokenFromHash,resultMessage} from '../site/assets/editorial-pages.mjs';
test('only valid fragment tokens are accepted',()=>{assert.equal(tokenFromHash('#token='+'a'.repeat(64)),'a'.repeat(64));for(const v of ['', '#token=invalid','#token='+ 'a'.repeat(65)])assert.equal(tokenFromHash(v),null);});
test('only exact server confirmation produces success text',()=>{assert.equal(resultMessage('confirm',true,{status:'confirmed'}),'Your subscription is confirmed.');assert.equal(resultMessage('unsubscribe',true,{status:'unsubscribed'}),'You have unsubscribed.');assert.match(resultMessage('confirm',true,{status:'unsubscribed'}),/could not/);assert.match(resultMessage('confirm',false,{status:'confirmed'}),/could not/);});

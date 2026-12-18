import test from "node:test";
import assert from "node:assert/strict";
import {detect, translator, questionText} from "../../src/lib/ai/language.ts";
test("detect language in synthetic team searches and replies",()=>{
  assert.equal(detect("Any padel in Gulberg tomorrow at 7 PM?"),"en");
  assert.equal(detect("Kal Gulberg mein padel 7 baje"),"roman");
  assert.equal(detect("کل گلبرگ میں پیڈل"),"ur");
  assert.equal(detect("aik ghanta"),"roman");
  assert.equal(detect("ایک گھنٹہ"),"ur");
});
test("switch reply language without altering search criteria",()=>{
  assert.equal(translator("roman")("one","aik","ایک"),"aik");
  assert.match(questionText("ur","duration","How long?"),/کتنی دیر/);
  assert.equal(questionText("en","duration","How long?"),"How long?");
});

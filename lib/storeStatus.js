// lib/storeStatus.js
// Store-wide "sold out" / temporary-closure switch.
//
// While STORE_SOLD_OUT is true the whole storefront shows every product as
// sold out and a banner appears above the navbar. Your real stock numbers in
// the database are untouched.
//
// TO REOPEN on 30 January 2027: set STORE_SOLD_OUT to false and redeploy.
// Nothing else needs to change — all actual stock levels come straight back.

export const STORE_SOLD_OUT = true;

// Human-readable reopen date shown in the banner.
export const STORE_REOPEN_DATE = "30th January 2027";

export const STORE_SOLD_OUT_MESSAGE = `We are officially sold out — we'll be back on ${STORE_REOPEN_DATE}.`;

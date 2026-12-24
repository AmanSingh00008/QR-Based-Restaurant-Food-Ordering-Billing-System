import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as helpers from './prep-filter.mjs';
test('includes only known positive prep times within limit, never implies unknown is fast', () => { assert.equal(helpers.matchesPrepLimit({prepMinutes:15},'15'),true); assert.equal(helpers.matchesPrepLimit({prepMinutes:16},'15'),false); assert.equal(helpers.matchesPrepLimit({prepMinutes:null},'15'),false); assert.equal(helpers.matchesPrepLimit({},''),true); });

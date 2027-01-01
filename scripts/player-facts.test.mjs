import test from 'node:test'
import assert from 'node:assert/strict'
import {playerFacts} from '../src/services/playerFacts.mjs'

test('profile contains only the three approved fields',()=>{
  assert.deepEqual(playerFacts({birth_date:'2000-08-28',country:'Thailand',joined:'2024-07-12',height:186,foot:'right'}),[
    ['Date of Birth','Aug 28, 2000'],['Country','Thailand'],['Joined Team','Jul 12, 2024']
  ])
})
test('missing join date stays unknown and month precision is preserved',()=>{
  assert.equal(playerFacts({created_at:'2026-01-01'})[2][1],'—')
  assert.equal(playerFacts({joined:'2026-02-30'})[2][1],'—')
  assert.equal(playerFacts({joined:'2024-07'})[2][1],'Jul 2024')
})

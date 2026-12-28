import test from 'node:test';
import assert from 'node:assert/strict';
import {positionSummary} from '../src/services/positionSummary.mjs';

test('profile roles are stable, additional positions count only distinct matches in the selection',()=>{
  const player={position:'CB',secondary_position:'CDM'};
  const games=['RB','RB','LB','CB',null].map((position,i)=>({key:'cup/'+i,position}));
  assert.deepEqual(positionSummary(player,[...games,games[0]]),[
    {pos:'CB',kind:'primary',count:1},{pos:'CDM',kind:'secondary',count:0},
    {pos:'RB',kind:'other',count:2},{pos:'LB',kind:'other',count:1}
  ]);
  assert.deepEqual(positionSummary({position:'CB',secondary_position:'CB'},[]),[{pos:'CB',kind:'primary',count:0}]);
});

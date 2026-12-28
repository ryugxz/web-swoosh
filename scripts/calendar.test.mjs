import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clubId, featuredMatch, homeMatches, tournamentCalendar } from '../src/services/fixtures.js';

test('FT calendar numbers competition dates in Bangkok before filtering clubs', () => {
  const dates = ['11-03','11-04','11-10','11-11','11-17','11-18','11-25','12-01','12-02','12-08','12-09','12-15','12-16','12-22'];
  const rounds = [1,12,2,11,3,11,10,5,10,6,9,7,9,8];
  const matches = dates.map((date,i)=>({team:[{},{}],kickOff:'2026-'+date+'T15:30:00Z',matchDay:rounds[i]}));
  const calendar = tournamentCalendar([...matches.reverse(),
    {team:[{},{}],kickOff:'2026-11-30T17:05:00Z',matchDay:4},
    {team:[{},{}],kickOff:null,matchDay:1}
  ]);
  assert.deepEqual(calendar.map(m=>m.matchDay),[1,2,3,4,5,6,7,8,8,9,10,11,12,13,14,'TBC']);
  assert.equal(calendar.at(-2).sourceMatchDay,8);
});

test('home highlights the nearest club fixture, then the latest status', () => {
  const now = Date.parse('2026-12-22T15:00Z');
  const game = {team:[{}, {_id:clubId}],kickOff:'2026-12-22T16:00Z'};
  const calendar = tournamentCalendar([game,{...game,team:[{},{}],kickOff:'2026-12-22T15:30Z'}]);
  assert.equal(featuredMatch(calendar, now).match.kickOff,game.kickOff);
  assert.equal(featuredMatch(calendar, now+3600000).label,'Awaiting result');
  assert.equal(featuredMatch([{...game,fullTime:[0,0]}], now+3600000).label,'Latest result');
  assert.equal(featuredMatch([], now).match, undefined);
});

test('home carousel keeps the nearest fixture centred and handles incomplete schedules', () => {
  const games = Array.from({length:10}, (_,i)=>({
    matchId:i, team:[null,{_id:clubId}], kickOff:new Date(1000*(i+1)).toISOString()
  }));
  const view = homeMatches([{team:[{},{}]}, ...games],5000);
  assert.deepEqual(view.games.map(m=>m.matchId),[2,3,4,5,6,7,8]);
  assert.equal(view.focus,3);
  assert.equal(homeMatches(games,10000).label,'Awaiting result');
  assert.equal(homeMatches([{...games[0],fullTime:[0,1]}],10000).label,'Latest result');
  assert.equal(homeMatches([{...games[0],kickOff:null}],10000).label,'Next match');
  assert.deepEqual(homeMatches([],10000).games,[]);
});

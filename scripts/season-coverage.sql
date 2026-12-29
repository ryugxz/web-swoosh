-- ตรวจยอดรวมเท่านั้น ไม่ส่งออกข้อมูลผู้เล่น
with games as (
 select t.season,f.tournament,f.match_id,
 case when f.ft_sheet @> '{"held":true}' then 'held'
      when f.ft_sheet @> '{"rated":true}' then 'rated'
      when f.lineup_failures>0 then 'retry'
      when f.ft_sheet->'entries' is not null then 'roster'
      when f.lineup_checked is not null then 'empty' else 'pending' end as state,
 f.home_goals is not null and f.away_goals is not null as finished
 from football.fixtures f join football.tournaments t on t.id=f.tournament
 where '6609798d55398026bf3eac3b' in (f.home,f.away) and not t.hidden and t.season is not null
), coverage as (
 select season,count(distinct tournament) cups,count(*) games,count(*) filter(where finished) results,
 count(*) filter(where finished and state='rated') rated,
 count(*) filter(where finished and state='roster') roster,
 count(*) filter(where finished and state='pending') pending,
 count(*) filter(where finished and state='empty') empty,
 count(*) filter(where finished and state='retry') retry,
 count(*) filter(where finished and state='held') held
 from games group by season
), players as (
 select season,count(distinct player) players,count(distinct (tournament,match_id)) linked,count(*) apps,
 count(rating) ratings,count(goals) goals,count(assists) assists,count(shots) shots,
 count(completed) filter(where passes>0) passing,count(won) tackles,count(saves) saves,
 count(distinct (tournament,match_id)) filter(where rating is not null) rated_games
 from football.swoosh_appearances group by season
)
select * from coverage left join players using(season) order by season desc;

with calendar as (
 select c->>'season' season,m,case when m#>>'{team,0,_id}'='6609798d55398026bf3eac3b' then 0 else 1 end side
 from jsonb_array_elements(public.ft_calendar()) c cross join lateral jsonb_array_elements(c->'fixtures') m
 where '6609798d55398026bf3eac3b' in (m#>>'{team,0,_id}',m#>>'{team,1,_id}')
)
select season,count(*) games,count(*) filter(where m->'fullTime'->>1 is not null) scores,
 count(*) filter(where m->>'ambiguous'='true') ambiguous,count(r.ft_id) report_candidates,
 count(*) filter(where m->'team'->(1-side)->>'_id' is null) missing_opponent,
 count(*) filter(where m->>'kickOff' is null) undated
 from calendar left join public.club_reports r on r.ft_id::text=m->>'matchId'
 group by season order by season desc;

-- ตรวจความตรงกันของปฏิทินและผลที่ใช้จัดอันดับ โดยคืนเฉพาะยอดรายฤดูกาล
with calendar as (
 select c->>'season' season,'ft:'||(c->>'id') tournament,m->>'matchId' mid,
 m#>>'{team,0,_id}' home,m#>>'{team,1,_id}' away,
 (m#>>'{fullTime,0}')::int hg,(m#>>'{fullTime,1}')::int ag
 from jsonb_array_elements(public.ft_calendar()) c cross join lateral jsonb_array_elements(c->'fixtures') m
 where '6609798d55398026bf3eac3b' in (m#>>'{team,0,_id}',m#>>'{team,1,_id}')
), check_games as (
 select c.*, f.home is not null and (c.home,c.away,hg,ag)=(f.home,f.away,f.home_goals,f.away_goals) ok
 from calendar c left join football.fixtures f on f.tournament=c.tournament and f.match_id::text=c.mid
)
select season,count(*) games,count(distinct (tournament,mid)) unique_keys,count(*) filter(where ok) aligned,
 (select count(*) from football.swoosh_appearances a where a.season=g.season and exists(select 1 from check_games x where x.season=a.season and x.tournament=a.tournament and x.mid=a.match_id::text and x.ok)) linked,
 (select count(*) from public.players where is_active) active
 from check_games g group by season order by season desc;

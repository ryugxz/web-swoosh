import { demoFT } from './football-demo.mjs';
import { buildReview, cleanGame } from '../supabase/functions/sync-matches/logic.mjs';

export async function seedAutoDemo(db) {
  await seedEaDemo(db);
  await db.exec(`update football.fixtures set ft_sheet='{"rated":false,"held":false,"entries":[{"person":"demo-8","name":"Demo Eight","role":"start"}]}'
    where tournament='ft:A' and match_id=2 and ft_sheet is null;
    select football.refresh_ea_auto();`);
}

export async function seedEaDemo(db) {
  for (const ft of demoFT().calendars.A.slice(1)) {
    const [goals,against]=ft.fullTime;
    const raw={matchId:String(38000+ft.matchId),timestamp:Date.parse(ft.kickOff)/1000,
      clubs:{671277:{score:goals,matchType:5},22:{score:against,matchType:5}},
      players:{671277:{3801:{playername:'Demo Eight',rating:'7.4',goals:String(goals),assists:'0',passesmade:15,passattempts:17}}}};
    const game=cleanGame(raw);
    if (ft.matchId===2) game.game.clubs['671277'].players.push({playername:'Demo Nine',assists:1,goals:0});
    ft.team[0].eaClubId=671277;
    ft.team[1].eaClubId=22;
    const {report}=buildReview(ft,[game]);
    await db.query('insert into public.club_games values ($1,$2,$3) on conflict do nothing',[game.id,game.kickoff,game.game]);
    await db.query('insert into public.club_reports values ($1,$2,$3) on conflict do nothing',[ft.matchId,game.id,report]);
  }
}

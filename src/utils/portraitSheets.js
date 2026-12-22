import back4 from '../assets/images/roster/back-4.webp';
import back3 from '../assets/images/roster/back-3.webp';
import back2 from '../assets/images/roster/back-2.webp';
import back1 from '../assets/images/roster/back-1.webp';
import back0 from '../assets/images/roster/back-0.webp';
import defenders from '../assets/images/roster/team-0.webp';
import midfield from '../assets/images/roster/team-1.webp';
import captains from '../assets/images/roster/team-2.webp';
import trio from '../assets/images/roster/team-3.webp';
import unnumbered from '../assets/images/roster/team-4.webp';

// The numbers here describe the artwork, never the number shown in the UI.
// Only use these campaign portraits while the source photo and shirt still match.
const photos = new Map();
function sheet(image, back, rows) {
  const cols = rows.length === 3 ? 3 : 2;
  rows.forEach(([id, number, offsetX = 0, offsetY = 0], i) => {
    photos.set(id, { image, back, number, offsetX, offsetY, cols, x: i % cols, y: Math.floor(i / cols) });
  });
}
sheet(defenders, back0, [
  ['07f7da92-b60b-40e6-94fd-d3e6552af98d', 1, -4, -16], // fone_th
  ['d8558019-9552-4031-9eb0-213198fcef81', 3],
  ['a65d4f54-ddc7-4a59-b8e3-b22084bf0c7e', 4],
  ['108d534f-f385-4fda-8635-45a0a92e422d', 5],
]);
sheet(midfield, back1, [
  ['14319761-b7d9-4774-92e9-c6024e84c3b9', 6, 16],
  ['f638ecfb-e33a-4956-ad3b-413eaa7b5b64', 9, 13],
  ['2400dea4-1b10-41a3-b267-a253412290c8', 11, 12, 36],
  ['159a2d56-aac3-4251-b20e-221714094e4c', 14, 4, 27],
]);
sheet(captains, back2, [
  ['bae7f3f1-772d-46e2-bd50-a0b8dd1710ca', 15],
  ['e060321a-9f96-4640-baf2-f0cbe0ca2bf0', 22],
  ['87149a7c-244f-4b76-83cb-8d0681cb5922', 23],
  ['99f1dd91-4df2-4f36-ac8d-86432f462ba6', 24, 10],
]);
sheet(trio, back3, [
  ['20bc11ca-a374-43c3-9bc7-ec771326f1a0', 26],
  ['9dda6a87-5f4a-4a60-b8d8-82b8111a4ad5', 88, -12, 12],
  ['69654d8e-4703-493a-9d3d-bd80d38a823f', 96],
]);
sheet(unnumbered, back4, [
  ['f649288e-33b4-41a7-ac8b-fdc7fc20d826', null],
  ['66138337-9a02-4acd-aa8b-0f6003ff6881', null],
  ['5ff7df4b-484e-437c-b0e8-5a839b1ef498', null],
  ['a5da08cc-81db-4bd2-a343-c119fdb2ccfd', null],
]);

export function portraitSheet(player) {
  const shot = photos.get(player.id);
  if (!shot || !player.photo_url?.endsWith('/firebase-swoosh-hub/' + player.firebase_id + '/photo.jpg')) return null;
  if ((player.position === 'GK') !== (shot.number === 1)) return null;
  return shot;
}

export function sheetStyle(shot) {
  return {
    width: shot.cols * 100 + '%', height: shot.cols === 3 ? '100%' : '200%',
    left: -100 * shot.x + '%', top: -100 * shot.y + '%',
  };
}

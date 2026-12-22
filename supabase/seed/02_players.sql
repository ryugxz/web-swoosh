-- Development squad seed data.
-- Players are seeded without auth linkage and use ON CONFLICT for repeatable runs.

insert into public.players (
  first_name,
  last_name,
  nickname,
  shirt_number,
  position,
  secondary_position,
  foot,
  country,
  height,
  weight,
  status,
  is_active
) values
  -- First Team
  ('', '', 'foneth', 1, 'GK', null, 'right', 'Thailand', 188, 80, 'active', true),
  ('', '', 'golfdisidez', 3, 'CB', null, 'right', 'Thailand', 185, 78, 'active', true),
  ('', '', 'AwayLikeIce', 4, 'CAM', 'CM', 'right', 'Thailand', 178, 72, 'active', true),
  ('', '', 'rernaja_', 5, 'CM', 'CDM', 'right', 'Thailand', 176, 70, 'active', true),
  ('', '', 'dunk17', 6, 'CB', null, 'right', 'Thailand', 184, 76, 'active', true),
  ('', '', 'Diogodaluar', 7, 'ST', 'CAM', 'right', 'Thailand', 180, 75, 'active', true),
  ('', '', 'pisitmic', 8, 'CAM', 'ST', 'right', 'Thailand', 174, 68, 'active', true),
  ('', '', 'TtentT', 9, 'ST', null, 'right', 'Thailand', 195, 77, 'active', true),
  ('', '', 'Codythemidfield', 10, 'CM', null, 'right', 'Thailand', 177, 71, 'active', true),
  ('', '', 'AndyX_WSP', 11, 'CM', 'RB', 'right', 'Thailand', 175, 69, 'active', true),
  ('', '', 'FR4NKFURTS', 23, 'CB', 'LB', 'left', 'Thailand', 186, 79, 'active', true),
  ('', '', 'Ryugxz', 25, 'RB', 'LB', 'right', 'Thailand', 182, 67, 'active', true),
  ('', '', 'sniperzoom0', 69, 'CDM', 'CM', 'right', 'Thailand', 180, 74, 'active', true),
  ('', '', 'HuAnGJui', 96, 'CB', 'ST', 'right', 'Thailand', 187, 82, 'active', true),

  -- Spare Players (ไม่ใส่เบอร์เสื้อ หรือรันเบอร์สำรอง)
  ('', '', 'MackyArnakorn', 00, 'CM', 'CAM', 'right', 'Thailand', 175, 70, 'injured', false),
  ('', '', 'phetjkr', 00, 'ST', 'LW', 'right', 'Thailand', 178, 72, 'retired', false),
  ('', '', 'nine1870', 99, 'CB', 'CDM', 'right', 'Thailand', 183, 75, 'injured', false)

on conflict (shirt_number) do update set
  first_name = excluded.first_name,
  last_name = excluded.last_name,
  nickname = excluded.nickname,
  position = excluded.position,
  secondary_position = excluded.secondary_position,
  foot = excluded.foot,
  country = excluded.country,
  height = excluded.height,
  weight = excluded.weight,
  status = excluded.status,
  is_active = excluded.is_active;

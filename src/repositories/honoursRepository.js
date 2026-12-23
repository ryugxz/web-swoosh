import { supabase } from '../lib/supabase';

export const previewOnly = import.meta.env.DEV && import.meta.env.VITE_HONOURS_BACKEND !== 'supabase';
const key = 'swoosh.honours.preview.v1';
export const initialHonours = [
  { id: 'tel', name: 'TEL Cup', edition: '2025', type: 'cup' },
  { id: 'fusion', name: 'FT Fusion League', edition: 'Season 2 · 2024/25', type: 'league' },
];

export async function listHonours() {
  if (previewOnly) return JSON.parse(localStorage.getItem(key)) ?? initialHonours;
  const { data, error } = await supabase.from('club_honours')
    .select('id,name,edition,type').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function saveHonour({ id, name, edition, type }) {
  const values = { name: name.trim(), edition: edition.trim(), type };
  if (!values.name || !values.edition) throw new Error('Enter the competition and season.');
  if (previewOnly) {
    const rows = await listHonours();
    if (rows.some(row => row.id !== id && row.name.toLowerCase() === values.name.toLowerCase()
      && row.edition.toLowerCase() === values.edition.toLowerCase())) {
      throw new Error('This title already exists for this season.');
    }
    const next = id ? rows.map(row => row.id === id ? { id, ...values } : row)
      : [{ id: crypto.randomUUID(), ...values }, ...rows];
    localStorage.setItem(key, JSON.stringify(next));
    return;
  }
  const table = supabase.from('club_honours');
  const { error } = await (id ? table.update(values).eq('id', id) : table.insert(values)).select('id').single();
  if (error?.code === '23505') throw new Error('This title already exists for this season.');
  if (error) throw error;
}

export async function removeHonour(id) {
  if (previewOnly) {
    localStorage.setItem(key, JSON.stringify((await listHonours()).filter(row => row.id !== id)));
    return;
  }
  await supabase.from('club_honours').delete().eq('id', id).select('id').single().throwOnError();
}

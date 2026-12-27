if(import.meta.env.DEV && !import.meta.env.VITE_DEV_ONLY_BACKEND){
  if(!location.hash) location.hash='/admin';
  import('./offline.jsx');
}

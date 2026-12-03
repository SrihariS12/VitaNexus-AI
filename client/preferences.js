import { useSyncExternalStore } from 'react';

const key='vitanexus-preferences';
const listeners=new Set();
const defaults={theme:'light',motion:true};

function read(){
  try {
    const saved=JSON.parse(localStorage.getItem(key)||'null');
    return {theme:saved?.theme==='dark'&&saved?.palette==='light-clinical'?'dark':'light',motion:saved?.motion!==false};
  } catch { return defaults; }
}
let preferences=read();

function renderPreferences(){
  document.documentElement.dataset.vitaTheme=preferences.theme;
  document.documentElement.dataset.vitaMotion=preferences.motion?'on':'off';
  listeners.forEach(listener=>listener());
}
renderPreferences();
window.addEventListener('storage',event=>{
  if(event.key===key||event.key===null){preferences=read();renderPreferences();}
});

export function setPreference(update){
  preferences={...preferences,...update};
  try{localStorage.setItem(key,JSON.stringify({...preferences,palette:'light-clinical'}));}catch{/* Still apply for this tab. */}
  renderPreferences();
}

export function usePreferences(){
  return useSyncExternalStore(listener=>{
    listeners.add(listener);
    return ()=>listeners.delete(listener);
  },()=>preferences);
}

export function reducedMotion(){
  return !preferences.motion||matchMedia('(prefers-reduced-motion: reduce)').matches;
}

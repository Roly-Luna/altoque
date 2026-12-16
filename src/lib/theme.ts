// Tema claro/oscuro. Solo se guarda "light" o "dark" en el navegador (preferencia visual, nada sensible).
export const THEME_KEY = "altoque-theme";

/**
 * Corre en <head> antes de pintar: aplica el tema guardado o, si no hay, el del sistema.
 * Así no hay parpadeo al cargar.
 */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t}catch(e){}})()`;

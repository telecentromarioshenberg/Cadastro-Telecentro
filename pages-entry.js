// Entrada estática para publicação direta da branch main.
const style = document.createElement('link');
style.rel = 'stylesheet';
style.href = new URL('./assets/index-kreUt7A_.css?v=motion-ui-1', import.meta.url).href;
document.head.append(style);
try {
  await import(new URL('./assets/index-fNDnujFS.js?v=20261210-session-2', import.meta.url).href);
} catch (error) {
  console.error('Falha ao iniciar Cadastro Telecentro:', error);
  const status = document.getElementById('boot-status');
  if (status) status.textContent = 'Não foi possível iniciar. Atualize a página e tente novamente.';
}

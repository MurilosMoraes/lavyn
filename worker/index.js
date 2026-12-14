// Porteiro do site: manda http → https e www → domínio sem www, com 301 (bom para o Google).
// Todo o resto é servido direto dos arquivos do build (dist/).
const DOMAIN = 'lavyn.com.br';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const ours = url.hostname === DOMAIN || url.hostname === `www.${DOMAIN}`;
    if (ours && (url.protocol === 'http:' || url.hostname !== DOMAIN)) {
      url.protocol = 'https:';
      url.hostname = DOMAIN;
      return Response.redirect(url.toString(), 301);
    }
    return env.ASSETS.fetch(request);
  },
};

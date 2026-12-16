// Tudo que a Lavyn precisa editar fica aqui: contato, preços, portfólio e perguntas.

export const site = {
  name: 'Lavyn',
  role: 'Artista de assets para jogos',
  title: 'Lavyn · Game art de fantasia: assets 2D e 3D prontos no Blender',
  description:
    'Assets para jogos desenhados à mão e modelados no Blender: props, personagens e cenários prontos para Unity, Unreal e Godot. Concept, modelo, textura e entrega em .blend, .fbx e .glb.',
  url: 'https://lavyn.com.br/',
  // Preencha quando tiver um e-mail real; vazio, o site esconde os links de e-mail.
  email: '',
  // Número no formato internacional, só dígitos (55 + DDD + número).
  whatsapp: '5555992063954',
  // Adicione os perfis reais, ex.: { label: 'Instagram', href: 'https://www.instagram.com/usuario' }
  socials: [] as { label: string; href: string }[],
};

export type Rarity = 'comum' | 'raro' | 'epico' | 'lendario';
export const rarities: Record<Rarity, { label: string; color: string }> = {
  comum: { label: 'Comum', color: '#6b5f50' },
  raro: { label: 'Raro', color: '#2f5d7c' },
  epico: { label: 'Épico', color: '#5b3a78' },
  lendario: { label: 'Lendário', color: '#8f1d22' },
};

// Artes do portfólio. Para adicionar uma nova: coloque a imagem em src/assets/portfolio/
// e acrescente um item aqui com o nome do arquivo em `image`.
export const portfolio: {
  image: string;
  title: string;
  kind: string;
  note: string;
  rarity: Rarity;
  wide?: boolean;
}[] = [
  { image: 'cajado-corvo.jpg', title: 'Cajado do corvo', kind: 'Arma · concept', note: 'Caveira, corvo e amarrações cruzadas, pronto para virar 3D', rarity: 'lendario' },
  { image: 'foice-dupla.jpg', title: 'Foice dupla', kind: 'Arma · concept', note: 'Duas lâminas e fitas rasgadas, no mesmo traço do cajado', rarity: 'epico' },
  { image: 'casa-vitoriana.jpg', title: 'Casa vitoriana', kind: 'Cenário · ilustração', note: 'Fachada, jardim e varanda em traço fino: base para modelar um ambiente inteiro', rarity: 'raro', wide: true },
];

// Demos de voz. Coloque os áudios (mp3, m4a ou wav) em public/voz/ e os desenhos
// dos personagens em src/assets/voz/, e liste aqui. Enquanto a lista estiver vazia,
// a seção de voz não aparece no site. Exemplo:
// { file: 'lume.mp3', image: 'lume.jpg',
//   pt: { title: 'Lume', kind: 'Criança · medo', desc: 'Órfã perdida perto da cripta, com uma lanterna quase apagando.' },
//   en: { title: 'Lume', kind: 'Child · fear', desc: 'An orphan lost near the crypt, holding a dying lantern.' } },
export const voices: {
  file: string;
  image?: string;
  pt: { title: string; kind: string; desc?: string };
  en: { title: string; kind: string; desc?: string };
}[] = [];

export const steps = [
  {
    title: 'Briefing',
    text: 'Você conta o jogo, a câmera, a engine e manda referências. Em até 1 dia útil sai o orçamento fechado.',
    days: 1,
  },
  {
    title: 'Concept desenhado à mão',
    text: 'Esboços em 2D com vistas de frente, lado e costas. Você aprova o desenho antes de qualquer polígono.',
    days: 3,
  },
  {
    title: 'Modelagem e textura no Blender',
    text: 'Topologia limpa, UVs organizadas e textura no estilo do seu jogo. Você recebe prévias em turntable.',
    days: 5,
  },
  {
    title: 'Entrega pronta para a engine',
    text: 'Arquivos exportados, testados e nomeados. É arrastar para o projeto e usar.',
    days: 1,
  },
];

// Preços de referência em reais. Ajuste à vontade: a estimativa do formulário usa estes números.
export const pricing = {
  types: [
    { id: 'prop', label: 'Prop simples', hint: 'Poção, caixa, moeda, ferramenta', base: 250 },
    { id: 'hero', label: 'Prop detalhado', hint: 'Arma, baú, item de destaque', base: 650 },
    { id: 'char', label: 'Personagem', hint: 'Com rig básico pronto para animar', base: 1800 },
    { id: 'env', label: 'Pack de cenário', hint: 'Peças modulares que se encaixam', base: 1300 },
  ],
  styles: [
    { id: 'lowpoly', label: 'Low poly', mult: 1 },
    { id: 'stylized', label: 'Stylized pintado à mão', mult: 1.3 },
    { id: 'pbr', label: 'PBR semi-realista', mult: 1.6 },
  ],
  extras: [
    { id: 'anim', label: 'Animações (idle, abrir, atacar)', add: 0.45 },
    { id: 'lod', label: 'LODs para mobile', add: 0.15 },
    { id: 'source', label: 'Arquivos do concept em alta (PSD/Krita)', add: 0.1 },
  ],
  rush: 0.3,
};

export const packages = [
  {
    name: 'Item',
    pick: 'prop',
    from: 250,
    text: 'Um objeto do seu jogo, do desenho ao modelo texturizado.',
    items: ['1 concept com 2 rodadas de ajuste', 'Modelo e textura no estilo escolhido', '.blend, .fbx e .glb', 'Entrega em 5 a 7 dias'],
  },
  {
    name: 'Herói',
    pick: 'char',
    from: 1800,
    text: 'Personagem desenhado, modelado e com rig pronto para animar.',
    items: ['Model sheet com 3 vistas', 'Topologia preparada para animação', 'Rig básico com controles', 'Entrega em 3 a 4 semanas'],
    featured: true,
  },
  {
    name: 'Mundo',
    pick: 'env',
    from: 1300,
    text: 'Peças modulares que se encaixam no grid para montar fases inteiras.',
    items: ['8 a 15 peças em um atlas', 'Encaixe em grid de 1 metro', 'Colisores simples inclusos', 'Entrega em 2 a 3 semanas'],
  },
];

export const engines = ['Unity', 'Unreal', 'Godot', 'Roblox', 'Three.js / Web', 'Outra'];

export const formats = ['.blend', '.fbx', '.glb', '.obj', 'PNG 4K', 'Texturas PBR', 'Atlas', 'LODs', 'Turntable .mp4', 'Concept em PSD'];

export const faq = [
  {
    q: 'Posso usar os assets em um jogo comercial?',
    a: 'Pode. A licença de uso comercial vem inclusa: você pode vender o jogo, fazer trailer e divulgar. O que não pode é revender os arquivos como asset pack.',
  },
  {
    q: 'Você trabalha só com Blender?',
    a: 'Os arquivos são produzidos no Blender e exportados para o formato da sua engine. Você recebe o .blend original junto, então pode ajustar o que quiser depois.',
  },
  {
    q: 'E se eu não gostar do resultado?',
    a: 'Você aprova o concept em 2D antes da modelagem, justamente para nada mudar de rumo no 3D. Cada etapa tem duas rodadas de ajuste incluídas.',
  },
  {
    q: 'Como funciona o pagamento?',
    a: 'Metade para começar e metade na entrega final, por Pix ou cartão. Para clientes de fora do Brasil, também por PayPal ou Wise em dólar.',
  },
  {
    q: 'Você faz só o desenho 2D, sem o 3D?',
    a: 'Faço. Concept art, model sheet e ilustração de item funcionam como serviço separado, com prazo e preço menores.',
  },
  {
    q: 'Meu jogo é pixel art ou 2D. Serve?',
    a: 'Serve. Dá para renderizar os modelos 3D em sprites com o mesmo ângulo e paleta do seu jogo, em quantos frames a animação precisar.',
  },
];

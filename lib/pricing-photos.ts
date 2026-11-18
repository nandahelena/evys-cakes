// Fotos de produto que a Evy pode escolher para um item na tela "Preços" (arquivos em public/fotos).
// Lista fixa: na Vercel, a pasta public/ não fica disponível para leitura no servidor. Foto nova = arquivo + linha aqui.
export const PRODUCT_PHOTOS = [
  { src: '/fotos/brigadeiro-azul.jpg', label: 'Brigadeiro azul' },
  { src: '/fotos/flor-magenta.jpg', label: 'Flor magenta' },
  { src: '/fotos/flor-azul.jpg', label: 'Flor azul' },
  { src: '/fotos/florzinha-vermelha.jpg', label: 'Florzinha vermelha' },
  { src: '/fotos/tres-docinhos.jpg', label: 'Três docinhos' },
  { src: '/fotos/bandeja-brilho.jpg', label: 'Bandeja com brilho' },
  { src: '/fotos/cesta-lilas.jpg', label: 'Cesta lilás' },
  { src: '/fotos/verde-branco.jpg', label: 'Verde e branco' },
  { src: '/fotos/geleia-vermelha.jpg', label: 'Geleia vermelha' },
  { src: '/fotos/cupcake.jpg', label: 'Cupcake' },
  { src: '/fotos/surpresa-de-uva.jpg', label: 'Surpresa de uva' },
  { src: '/fotos/mini-pao-de-mel.jpg', label: 'Mini pão de mel' },
  { src: '/fotos/bolo-felicidades.jpg', label: 'Bolo Felicidades' },
] as const;

export const PHOTO_SRCS: readonly string[] = PRODUCT_PHOTOS.map((p) => p.src);

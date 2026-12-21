# SEO — GeoFissura

## Configuração implementada

- `src/lib/site.ts`: URL canônica e textos centrais.
- `src/app/layout.tsx`: `metadataBase`, título, descrição, palavras-chave,
  Open Graph, Twitter, `robots`, verificação do Google e JSON-LD.
- `src/app/page.tsx`: canonical e hreflang da home.
- `src/app/robots.ts` e `src/app/sitemap.ts`: gerados em `/robots.txt` e
  `/sitemap.xml`.
- `src/app/opengraph-image.tsx` e `src/app/icon.svg`: imagem social e favicon.
- `src/app/(auth)/layout.tsx` e `src/app/(dashboard)/layout.tsx`: `noindex`
  em login, cadastro e área autenticada.
- `src/middleware.ts`: libera `robots.txt`, `sitemap.xml`, `opengraph-image`,
  ícones e `.well-known` sem exigir sessão.

## Variáveis de ambiente (Vercel)

```text
NEXT_PUBLIC_SITE_URL=https://geofissura.com.br
GOOGLE_SITE_VERIFICATION=<conteúdo do meta tag do Search Console>
```

`GOOGLE_SITE_VERIFICATION` só é necessário se a propriedade no Search Console
foi verificada por **HTML tag**. Se a verificação foi por DNS, deixe vazia.

## Search Console — passos

1. Adicionar propriedade de domínio `geofissura.com.br`.
2. Verificar por DNS (recomendado) ou HTML tag.
3. Enviar `https://geofissura.com.br/sitemap.xml` em **Sitemaps**.
4. Usar **Inspecionar URL** na home e pedir **Solicitar indexação**.
5. Confirmar que o snippet usa o título/descrição desejados.

## Observações

- A área privada não deve ser indexada; ela está protegida e marcada
  `noindex, nofollow`.
- O domínio canônico é `geofissura.com.br`, não o domínio `*.vercel.app`.
- Mudanças em metadata exigem deploy e novo pedido de indexação no Search
  Console.

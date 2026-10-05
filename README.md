# Landing Pages

| Página | Pasta | Descrição |
| --- | --- | --- |
| OnV — Obra no Varejo · Pisos de Concreto & Radier ([ao vivo](https://onv-pisos.vercel.app)) | [`onv-pisos/`](onv-pisos/) | Landing page de conversão para radier e pisos de concreto com acabamento mecanizado (Eng. Francisco José Junqueira). |
| Clínica Essencial — Harmonização Facial em Franca-SP | [`clinica-essencial/`](clinica-essencial/) | Landing page de conversão (WhatsApp) para a Clínica Essencial Estética Avançada ([ao vivo](https://clinica-essencial.vercel.app)). |

## onv-pisos

Página estática (HTML + CSS + JS puro, sem build). Para visualizar localmente:

```bash
npx serve onv-pisos
```

Para publicar, basta servir a pasta `onv-pisos/` em qualquer hospedagem estática (Vercel, Netlify, GitHub Pages, Hostinger etc.).

**Conversão**
- Todos os CTAs levam ao WhatsApp `(16) 99131-2269` com mensagem pré-preenchida.
- O formulário de orçamento monta a mensagem (nome, cidade, serviço, área, prazo, detalhes) e abre o WhatsApp — não precisa de backend.
- Botão flutuante de WhatsApp no desktop e barra fixa "Ligar / Pedir orçamento" no mobile.
- Eventos `cta_click` e `generate_lead` são enviados para `window.dataLayer` (Google Tag Manager) e, se o Meta Pixel estiver instalado, `Contact` e `Lead` via `fbq`.

**Para ajustar antes de publicar**
- `og:image` / JSON-LD usam caminhos relativos; troque por URLs absolutas quando o domínio final estiver definido.
- Adicione o snippet do GTM / Meta Pixel no `<head>` se for rodar tráfego pago.
- O texto "Atendimento na região" é genérico — vale citar as cidades atendidas.

## clinica-essencial

Página estática (HTML + CSS + JS puro). Visualizar: `npx serve clinica-essencial`.

- CTAs, formulário, botão flutuante e barra mobile levam ao WhatsApp `(16) 99407-1646`; eventos `cta_click` / `generate_lead` no `dataLayer`.
- Paleta e logos extraídas da identidade visual (dourado `#C0A04D`, nude `#E2CABD`, taupe `#7F6F63`).

**Para ajustar antes de publicar**
- Confirmar a lista de procedimentos (hoje: harmonização facial, contorno/volume, qualidade da pele).
- Adicionar fotos reais da clínica/equipe e depoimentos autorizados; incluir responsável técnico e registro (CRM/CRBM etc.), conforme normas de publicidade em saúde.
- Trocar caminhos relativos de `og:image`/JSON-LD por URLs absolutas e incluir GTM / Meta Pixel se for rodar tráfego pago.

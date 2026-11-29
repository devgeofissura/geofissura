# GeoFissura — Investigação do IP Público

> Resultado da verificação feita em 28–29/11/2026 para decidir entre DNS
> estático, DDNS e Cloudflare Tunnel.

---

## Medições

| Serviço | Retorno |
|---------|---------|
| `https://api.ipify.org?format=json` | `187.183.40.254` |
| `https://ipinfo.io/json` | `187.183.40.254` |
| `https://ifconfig.me/all.json` | IPv6 `2804:14c:3bad:10cd:648e:e36c:84dc:3f47` |

| Campo | Valor |
|-------|-------|
| ISP | Claro NXT Telecomunicações Ltda (AS28573) |
| Operação comercial | Virtua/NET |
| Cidade | Americana/SP |
| PTR | `bbb728fe.virtua.com.br` |
| IP local | `192.168.0.111` |
| Gateway | `192.168.0.1` (roteador CLARO, UI HTTP acessível) |

---

## Conclusão

**Não foi possível confirmar que o IP é fixo.** Evidências:

- O PTR `bbb728fe.virtua.com.br` é típico de pool residencial dinâmico.
- IP fixo na Claro normalmente é contrato separado, com bloco dedicado.
- O IP esteve estável nas três medições e nas primeiras execuções do monitor,
  mas estabilidade curta **não prova** fixação.

Para confirmação definitiva: consultar a Claro sobre "IP fixo" ou observar
mudanças após renovação de contrato/PPPoE/reboot do modem.

---

## Monitor ativo

| Campo | Valor |
|-------|-------|
| ID | `aut_2232ae7bf001K1f7pPgmihsLPN` |
| Nome | `Monitor IP publico (Claro)` |
| Frequência | A cada 6 horas |
| Timezone | `America/Sao_Paulo` |
| Estado | `active` |
| Execuções | 3 até 29/11/2026 09:15 (sem mudança detectada) |
| Próxima | 29/11/2026, 14:19 |
| Ação | Envia aviso ao OpenCode se o IP mudar |

O monitor consulta `api.ipify.org` e `icanhazip.com`, guarda o IP base e
registra cada mudança.

---

## Implicação arquitetural

Como o IP pode mudar:

| Opção | Adequado? | Motivo |
|-------|-----------|--------|
| Registro A estático para a casa | ❌ | Quebra quando o IP mudar |
| DDNS (No-IP, DuckDNS) | ⚠️ | Funciona, mas depende de porta aberta no roteador |
| **Cloudflare Tunnel** | ✅ | Sem IP fixo, sem port forwarding, hostname estável |
| IPv6 direto | ⚠️ | Prefixo delegado também pode mudar |

Decisão adotada: **Cloudflare Tunnel** para os serviços; site na Vercel.
Ver [cloudflare-tunnel.md](./cloudflare-tunnel.md).

---

## Comandos de verificação

```powershell
Invoke-RestMethod 'https://api.ipify.org?format=json'
Invoke-RestMethod 'https://ipinfo.io/json'
Resolve-DnsName -Name '187.183.40.254' -Type PTR
Get-NetRoute -DestinationPrefix '0.0.0.0/0' |
  Sort-Object RouteMetric | Select-Object -First 1 -ExpandProperty NextHop
```

---

## Referências

- [Cloudflare Tunnel](./cloudflare-tunnel.md)
- [Infraestrutura local](./infraestrutura-local.md)
- [Registro da sessão](./sessao-infraestrutura-2026-11.md)

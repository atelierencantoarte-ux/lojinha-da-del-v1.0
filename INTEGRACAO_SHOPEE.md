# Integração com a Shopee: próxima etapa
Pesquisa realizada em 25/12/2026. Este documento descreve um plano, não uma conexão implementada ou autorizada.

## Caminho recomendado
A Shopee possui uma Open Platform para aplicações autorizadas por vendedores. A documentação encontrada em cópias e bibliotecas públicas indica que há perfis Registered Business Seller e Third-Party Partner, e que a categoria aprovada do aplicativo determina os endpoints permitidos. A conta específica da Del não foi acessada, portanto sua elegibilidade, exigências de cadastro, categoria e permissões não estão confirmadas. As páginas oficiais de referência não retornaram o conteúdo completo na pesquisa; consulte-as dentro do console antes de implementar.

1. Acesse https://open.shopee.com/ com o responsável pela loja.
2. Consulte a jornada brasileira: https://open.shopee.com/developer-guide/736.
3. Verifique se pode registrar o aplicativo de uso da própria loja no perfil Registered Business Seller, ou outro perfil recomendado pela plataforma. Confirme requisitos de CNPJ, categoria, aprovação e a autorização de **leitura de pedidos**.
4. Crie e teste o app no ambiente de testes (sandbox), conforme as instruções. Autorize a loja pelo fluxo oficial e implemente no servidor a obtenção e renovação dos tokens. Referência: https://open.shopee.com/developer-guide/20.
5. Confirme endpoints disponíveis e campos obrigatórios/optional:
   - Lista de pedidos: https://open.shopee.com/documents/v2/v2.order.get_order_list
   - Detalhes: https://open.shopee.com/documents/v2/v2.order.get_order_detail
   - Solicite só dados indispensáveis: identificador de pedido, data-limite de postagem (verificar disponibilidade/semântica de `ship_by_date`), produtos, SKUs, variações, quantidades e status. Não é necessário coletar CPF, endereço ou telefone do comprador.
6. Só depois de validar uma resposta autorizada, conecte o backend ao painel. A sincronização deve ser somente leitura; o painel não precisa atualizar o envio na Shopee.

Referências adicionais:
- https://open.shopee.com/announcements/1400 (permissões por categoria; confirmar no console)
- https://github.com/EcomPHP/shopee-php/blob/master/src/Resources/Order.php (exemplo de biblioteca independente com get_order_list e get_order_detail; não é fonte oficial)
- https://www.kgcang.com/library/doc/sources%2Fshopee%2Fprofile.shopee.announcements%2Fopenapi-updates%2F2026%2F2026-08-17-br-welcome-guia-para-novos-desenvolvedores-principais-fluxos-e-duvidas (espelho não oficial de orientações)

## Arquitetura de produção proposta
Shopee Open Platform → backend seguro (Node.js ou equivalente) → banco de dados privado → frontend autenticado.
Um agendador executa a atualização às 07:00 e 17:00 (horário de Brasília), inclusive sem o monitor aberto. Opcionalmente, ofereça atualização manual e mostre data/hora da última sincronização bem-sucedida e erro de sincronização. O painel atual não possui agendador ou botão de sincronização fictícia.

### Requisitos mínimos do backend
- Guardar segredos e tokens no servidor (cofre/variáveis secretas), nunca em HTML, JavaScript do navegador, arquivos JSON públicos ou commits.
- Implementar assinatura e troca/renovação de tokens exclusivamente conforme a documentação vigente.
- Paginar todas as respostas, respeitar limites de taxa, registrar falhas, programar retentativas limitadas e não marcar sucesso em resposta incompleta.
- Buscar pedidos que exigem postagem; validar status e prazo. Tratar atualização de prazo, cancelamentos e envios reais sem sobrescrever o progresso da produção.
- Fazer upsert pela chave composta (shop_id, order_sn), manter identificadores de itens/SKUs e histórico de alterações. A etapa local de produção deve ser um campo separado do status oficial.
- Verificar a reconciliação dos pedidos pendentes em cada ciclo, não apenas novos pedidos; não excluir um pedido por ausência de uma única página da API.
- Autenticar a Del e proteger todas as rotas e o banco por conta/loja. Não enviar dados de cliente ao front, aos logs ou ao GitHub.
- Tratar o prazo como timestamp oficial convertido para Brasília, preservando também o instante exato na versão futura.

### Contrato proposto (não implementado)
`GET /api/orders` (autenticado, mesma origem ou CORS restrito) retornaria pedidos normalizados, por exemplo:
```json
{
  "orders": [
    {
      "id": "EXEMPLO-SEM-CONEXAO",
      "deadline": "2026-12-25",
      "stage": 0,
      "source": "shopee",
      "items": [
        {"name": "Bandeja oval", "variant": "Off-white", "qty": 2}
      ]
    }
  ],
  "lastSuccessfulSync": "2026-12-25T10:00:00Z"
}
```
O JSON acima é apenas descrição de contrato, não dado retornado pela Shopee. Os campos normalizados são compatíveis com `DelModel.checkOrder`. O banco definitivo deve separar estado local do status da plataforma, ter IDs globais por loja e persistir prazo exato, pois a v1 só guarda a data.
O adapter `js/shopee.js` está deliberadamente desconectado; não substitua a mensagem de desconexão por sucesso até existir resposta autenticada e validada.

## Alternativas se não conseguirem aprovação imediata
- Exportar pedidos pelo Seller Center, se o recurso estiver disponível, e desenvolver importador CSV/XLSX na próxima versão a partir de um arquivo anonimizado fornecido por vocês. A v1 aceita apenas backups JSON do próprio painel, não planilhas Shopee.
- Caso já usem um ERP integrado (como Bling ou UpSeller), verificar os recursos de API/exportação e seus termos. Pode ser um caminho intermediário autorizado, desde que os pedidos e a data de postagem estejam presentes.
- Não usar scraping com credenciais, cookies, endpoints internos ou contorno de autenticação; é frágil e pode infringir regras da plataforma.

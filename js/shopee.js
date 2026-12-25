/* Fronteira para integração futura. Não há autenticação, pedido HTTP nem
   simulação de sincronização. Nunca adicionar partner_key ou tokens aqui. */
window.DelShopee = Object.freeze({
  connected: false,
  sellerUrl: "https://seller.shopee.com.br/portal/sale/order?type=toship&source=to_process&invoice_status=all_type&sort_by=create_date_asc",
  reason: "Integração desativada: requer backend, aprovação do aplicativo e autorização da loja.",
  async fetchOrders() {
    throw new Error(this.reason);
  }
});

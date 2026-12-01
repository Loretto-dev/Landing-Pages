#!/usr/bin/env bash
# Duas ou mais vendas simultaneas da ultima peca: uma passa, as outras recebem "sem_estoque".
set -euo pipefail
psql -qAt <<'SQL'
insert into products (slug,title,status) values ('peca-unica','Peca unica','ativo');
insert into variants (product_id,sku) select id,'PECA-UNICA' from products where slug='peca-unica';
select ok from apply_stock_movement((select id from variants where sku='PECA-UNICA'),(select id from stock_locations),'entrada',1,null,null,'estoque inicial',null,'ini-unica');
SQL
N=30
for i in $(seq 1 $N); do
  psql -qAt -c "select code from apply_stock_movement((select id from variants where sku='PECA-UNICA'),(select id from stock_locations),'venda',1,'mercadolivre',null,null,null,'conc-$i')" > "/tmp/conc_$$_$i.out" &
done
wait
OK=$(cat /tmp/conc_$$_*.out | grep -c '^ok$' || true)
SEM=$(cat /tmp/conc_$$_*.out | grep -c '^sem_estoque$' || true)
rm -f /tmp/conc_$$_*.out
SALDO=$(psql -qAt -c "select on_hand from inventory_items where variant_id=(select id from variants where sku='PECA-UNICA')")
DRIFT=$(psql -qAt -c "select count(*) from inventory_drift")
echo "Concorrencia: $N vendas simultaneas da ultima peca -> $OK passou, $SEM sem estoque, saldo final $SALDO, divergencias $DRIFT"
[ "$OK" = 1 ] && [ "$SEM" = $((N-1)) ] && [ "$SALDO" = 0 ] && [ "$DRIFT" = 0 ] || { echo "FALHOU a concorrencia"; exit 1; }
echo "Concorrencia OK"

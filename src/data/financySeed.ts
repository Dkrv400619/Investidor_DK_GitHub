import { parseFinancyCsv } from '../utils/financyCsv';

const RAW_FINANCY_CSV = `Data;Descricao;Categoria;Conta;Tipo;Forma Pagamento;Status;Valor (BRL)
26/09/2027;Aspirador de pó;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-32,90
26/08/2027;Aspirador de pó;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-32,90
26/07/2027;Aspirador de pó;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-32,90
26/06/2027;Aspirador de pó;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-32,90
29/05/2027;Brasil Paralelo;Assinaturas;Nubank;Despesa;Cartão de Crédito;Prevista;-32,50
26/05/2027;Aspirador de pó;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-32,90
25/05/2027;Magalu;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-75,99
29/04/2027;Brasil Paralelo;Assinaturas;Nubank;Despesa;Cartão de Crédito;Prevista;-32,50
26/04/2027;Aspirador de pó;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-32,90
25/04/2027;Magalu;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-75,99
29/03/2027;Brasil Paralelo;Assinaturas;Nubank;Despesa;Cartão de Crédito;Prevista;-32,50
26/03/2027;Aspirador de pó;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-32,90
25/03/2027;Magalu;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-75,99
02/03/2027;lojas Impacto;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-52,99
28/02/2027;Brasil Paralelo;Assinaturas;Nubank;Despesa;Cartão de Crédito;Prevista;-32,50
26/02/2027;Aspirador de pó;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-32,90
25/02/2027;Magalu;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-75,99
02/02/2027;lojas Impacto;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-52,99
29/01/2027;Brasil Paralelo;Assinaturas;Nubank;Despesa;Cartão de Crédito;Prevista;-32,50
26/01/2027;Aspirador de pó;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-32,90
25/01/2027;Magalu;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-75,99
02/01/2027;lojas Impacto;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-52,99
29/12/2026;Brasil Paralelo;Assinaturas;Nubank;Despesa;Cartão de Crédito;Prevista;-32,50
26/12/2026;Aspirador de pó;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-32,90
25/12/2026;Magalu;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-75,99
11/12/2026;Revit;Assinaturas;Nubank;Despesa;Cartão de Crédito;Prevista;-32,00
02/12/2026;lojas Impacto;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-52,99
29/11/2026;Brasil Paralelo;Assinaturas;Nubank;Despesa;Cartão de Crédito;Efetivada;-32,50;Outros;Brasil Paralelo (6/12)
25/11/2026;Pagamento Fatura Nubank 11/2026;Transferência entre Contas;Nubank -> Destino;Transferência;Transferência;Efetivada;497,47;;
25/11/2026;Magalu;Compras;Nubank;Despesa;Cartão de Crédito;Efetivada;-75,99;Ferramentas;kit ferramentas (4/10)
23/11/2026;Primer;Assinaturas;Nubank;Despesa;Cartão de Crédito;Efetivada;-29,99;Netflix;Primer (3/3)
18/11/2026;Janta Pm;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-15,00;Restaurante;
17/11/2026;Transferência: Banpara ➔ Inter;Transferências;Banpara -> Inter;Transferência;Transferência;Efetivada;19,00;;
17/11/2026;BANCO INTER S A Boleto;Transferência entre Contas;Inter -> Nubank;Transferência;Transferência;Efetivada;55,90;;
17/11/2026;BANCO INTER S A Boleto;Dívidas e obrigações;Nubank;Despesa;Conta / Débito;Efetivada;-55,90;Acordo de dívida;
17/11/2026;Cafe da manhã;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-9,75;Padaria;
17/11/2026;Lanche;Alimentação;Nubank;Despesa;Cartão de Crédito;Efetivada;-15,23;Fast food;Lanche pizza
16/11/2026;Janta;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-12,50;Fast food;Pizza com o cmt
16/11/2026;Cafe da manhã;Alimentação;Nubank;Despesa;Cartão de Crédito;Efetivada;-10,33;Padaria;
14/11/2026;Combustível;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-100,00;Combustível;
13/11/2026;Cafe da manhã;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-13,00;Padaria;
12/11/2026;Sorvete;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-44,50;Bebidas;
12/11/2026;Combustível;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-50,00;Combustível;
11/11/2026;Conduítes;Moradia;Inter;Despesa;Conta / Débito;Efetivada;-112,00;Manutenção;para casa nova Eletrodutos
11/11/2026;Cafe da manhã;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-10,00;Padaria;
11/11/2026;Carne moída pra janta;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-30,60;Supermercado;
11/11/2026;Revit;Assinaturas;Nubank;Despesa;Cartão de Crédito;Efetivada;-32,00;;Revit (4/5)
09/11/2026;SUPERMERCADO PAULISTA;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-150,96;Supermercado;
09/11/2026;Cafe da manhã;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-5,00;Padaria;
08/11/2026;Sanitária Altamira;Gastos Fúteis;Inter;Despesa;Conta / Débito;Efetivada;-4,50;;rodoviária
08/11/2026;Passagem;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-110,00;Outros;
08/11/2026;Cafe da manhã;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-13,00;Padaria;Cafe da manhã medicilandia
08/11/2026;Google One;Assinaturas;Nubank;Despesa;Cartão de Crédito;Efetivada;-96,99;Armazenamento em nuvem;
07/11/2026;Supermercado Guerrerao;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-13,69;Supermercado;
07/11/2026;Supermercado Guerrerao;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-21,13;Supermercado;
07/11/2026;Corte de cabelo;Cuidados pessoais;Inter;Despesa;Conta / Débito;Efetivada;-30,00;Cabeleireiro;
07/11/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-18,99;Uber / 99;
07/11/2026;Lanche;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-7,00;Lanchonete;Lanche viagem tapioca
07/11/2026;Janta;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-35,00;Restaurante;Janta na viagem Belém Uruará
06/11/2026;Hotel;Gastos Fúteis;Inter;Despesa;Conta / Débito;Efetivada;-140,00;;
06/11/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-21,10;Uber / 99;
06/11/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-12,15;Uber / 99;
06/11/2026;Cafe da manhã;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-37,00;Padaria;
06/11/2026;Equatorial;Moradia;Inter;Despesa;Conta / Débito;Efetivada;-65,94;Energia elétrica;primeira fatura
06/11/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-13,96;Uber / 99;
06/11/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-10,49;Uber / 99;
06/11/2026;Passagem;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-400,00;Outros;passagem de Belém para Uruará
06/11/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-8,39;Uber / 99;
06/11/2026;Almoço;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-20,00;Delivery;
06/11/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-9,91;Uber / 99;
06/11/2026;Farda da pmpa;Compras;Inter;Despesa;Conta / Débito;Efetivada;-285,00;Roupas;Combat
06/11/2026;Churrascaria;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-50,00;;Churrascaria mix
06/11/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-14,98;Uber / 99;
06/11/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-12,20;Uber / 99;
05/11/2026;Google One;Assinaturas;Nubank;Despesa;Cartão de Crédito;Efetivada;-6,66;Armazenamento em nuvem;
05/11/2026;Quitação de débitos Santander;Dívidas e obrigações;Nubank;Despesa;Conta / Débito;Efetivada;-53,34;Acordo de dívida;
05/11/2026;Almoço;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-39,90;Restaurante;
05/11/2026;YouTube;Assinaturas;Nubank;Despesa;Cartão de Crédito;Efetivada;-26,90;YouTube;
05/11/2026;Almoço;Alimentação;Nubank;Despesa;Cartão de Crédito;Efetivada;-21,00;Restaurante;
04/11/2026;Cafe da manhã;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-7,10;Padaria;
04/11/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-4,60;Uber / 99;
04/11/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-4,60;Uber / 99;
04/11/2026;Farmácia;Saúde;Inter;Despesa;Conta / Débito;Efetivada;-24,48;Farmácia;Cetoconazol e shampo
03/11/2026;Transferência: Inter ➔ Nubank;Transferências;Inter -> Nubank;Transferência;Transferência;Efetivada;582,00;;
02/11/2026;lojas Impacto;Compras;Nubank;Despesa;Cartão de Crédito;Efetivada;-52,99;;lojas Impacto (6/10)
01/11/2026;Lanche;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-22,34;Lanchonete;Lanche em natal com os tios
01/11/2026;luiz;Gastos Fúteis;Inter;Despesa;Conta / Débito;Efetivada;-50,00;;
01/11/2026;99;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-6,69;Uber / 99;
01/11/2026;Tio Francisco;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-20,00;Supermercado;
31/10/2026;Tio Francisco;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-50,00
31/10/2026;Cafe da manhã;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-31,37
30/10/2026;Jogo simcyte;Lazer;Nubank;Despesa;Cartão de Crédito;Efetivada;-36,99
30/10/2026;Plano Internet;Assinaturas;Nubank;Despesa;Cartão de Crédito;Efetivada;-59,90
30/10/2026;Lanche;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-40,99
29/10/2026;Brasil Paralelo;Assinaturas;Nubank;Despesa;Cartão de Crédito;Prevista;-32,50
28/10/2026;Salário Gov;Salário;Banpara;Receita;Conta / Débito;Efetivada;6371,39
28/10/2026;99;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-9,01
28/10/2026;Compra de Ativo: CDBITAU - R.E;Investimentos;INVESTIMENTO;Despesa;Conta / Débito;Efetivada;-200,00
28/10/2026;doce;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-14,00
28/10/2026;RENATA REZENDE CARVALHO DE ALMEIDA;Moradia;Inter;Despesa;Conta / Débito;Efetivada;-3000,00
28/10/2026;Transferência: Inter ➔ INVESTIMENTO;Transferências;Inter -> INVESTIMENTO;Transferência;Transferência;Efetivada;0,00
28/10/2026;Transferência: Banpara ➔ Inter;Transferência entre Contas;Banpara -> Inter;Transferência;Transferência;Efetivada;0,00
28/10/2026;Transferência: Inter ➔ INVESTIMENTO;Transferências;Inter -> INVESTIMENTO;Transferência;Transferência;Efetivada;0,00
27/10/2026;Rendimento cdb;Investimentos;Inter;Receita;Conta / Débito;Efetivada;12,00
27/10/2026;Rico investimento;Investimentos;Inter;Despesa;Conta / Débito;Efetivada;-200,00
26/10/2026;Lanche;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-100,00
26/10/2026;Cafe da manhã;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-15,25
26/10/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-6,20
26/10/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-4,10
26/10/2026;Transferência: Inter ➔ Nubank;Transferências;Inter -> Nubank;Transferência;Transferência;Efetivada;0,00
25/10/2026;Magalu;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-75,99
24/10/2026;Bolos;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-15,00
24/10/2026;Bolos;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-5,00
23/10/2026;Primer;Assinaturas;Nubank;Despesa;Cartão de Crédito;Prevista;-29,99
23/10/2026;Seguro Cartão Protegido/plano Standard;Impostos e taxas;Inter;Despesa;Conta / Débito;Efetivada;-1,90
21/10/2026;Farmácia;Saúde;Inter;Despesa;Conta / Débito;Efetivada;-25,90
21/10/2026;2 Cafe hospital natal;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-8,00
21/10/2026;Cafe da manhã;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-9,90
17/10/2026;Pagamento Pai;Reembolsos;Inter;Receita;Conta / Débito;Efetivada;300,00
17/10/2026;Dr. castanha natal;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-40,00
17/10/2026;Ingresso Maior Caju;Lazer;Inter;Despesa;Conta / Débito;Efetivada;-50,00
17/10/2026;Exame de ultrassom do pai;Saúde;Inter;Despesa;Conta / Débito;Efetivada;-199,90
15/10/2026;BANCO INTER S A Boleto;Dívidas e obrigações;Inter;Despesa;Conta / Débito;Efetivada;-55,93
12/10/2026;Sorvete praia natal;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-64,80
12/10/2026;Cafe da manhã;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-14,00
11/10/2026;Revit;Assinaturas;Nubank;Despesa;Cartão de Crédito;Prevista;-32,00
11/10/2026;milk-shake em natal;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-26,90
11/10/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-10,50
11/10/2026;Google One;Assinaturas;Inter;Despesa;Conta / Débito;Efetivada;-9,49
10/10/2026;Cafe da manhã;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-30,43
09/10/2026;BANCO INTER S A Boleto;Dívidas e obrigações;Inter;Despesa;Conta / Débito;Efetivada;-54,41
09/10/2026;Jogo simcyte;Lazer;Inter;Despesa;Conta / Débito;Efetivada;-36,99
08/10/2026;água;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-16,00
07/10/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-8,30
07/10/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-19,28
07/10/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-23,09
07/10/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-23,20
07/10/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-8,94
06/10/2026;Supermercado Guerrerao;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-26,87
06/10/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-12,60
06/10/2026;uber Brasil;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-27,98
06/10/2026;Ações;Investimentos;Inter;Despesa;Conta / Débito;Efetivada;-164,27
05/10/2026;Hotel;Gastos Fúteis;Inter;Despesa;Conta / Débito;Efetivada;-212,00
05/10/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-10,41
05/10/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-7,13
05/10/2026;Boliche;Gastos Fúteis;Inter;Despesa;Conta / Débito;Efetivada;-82,50
05/10/2026;Pagamento Fatura 9/2026;Transferência entre Contas;Nubank -> Destino;Pgto. Fatura;Transferência;Efetivada;0,00
04/10/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-13,50
04/10/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-12,90
04/10/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-10,40
03/10/2026;Ifood;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-46,99
02/10/2026;Investimento CDB;Investimentos;Inter;Despesa;Conta / Débito;Efetivada;-200,00
02/10/2026;Investimento cripto;Investimentos;Inter;Despesa;Conta / Débito;Efetivada;-200,00
02/10/2026;Transferência: Nubank ➔ Inter;Transferências;Nubank -> Inter;Transferência;Transferência;Efetivada;0,00
02/10/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-13,05
02/10/2026;água;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-6,00
02/10/2026;Cafe da manhã;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-30,40
02/10/2026;99;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-12,30
02/10/2026;EPI Cecília;Gatos variados;Nubank;Despesa;Conta / Débito;Efetivada;-90,00
02/10/2026;Transferência: Banpara ➔ Nubank;Transferências;Banpara -> Nubank;Transferência;Transferência;Efetivada;0,00
02/10/2026;Energia casa marli;Moradia;Nubank;Despesa;Conta / Débito;Efetivada;-130,00
02/10/2026;Aluguel casa Marli;Moradia;Nubank;Despesa;Conta / Débito;Efetivada;-700,00
02/10/2026;Salário 13;Salário;Banpara;Receita;Conta / Débito;Efetivada;2444,00
02/10/2026;lojas Impacto;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-52,99
02/10/2026;Supermercado Guerrerao;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-22,66
01/10/2026;Atacadao;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-56,16
01/10/2026;Lanche;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-35,00
01/10/2026;uber Brasil;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-8,73
01/10/2026;uber Brasil;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-11,37
01/10/2026;Impressão de Documents;Gatos variados;Inter;Despesa;Conta / Débito;Efetivada;-6,00
01/10/2026;Aluguel casa Uruará;Moradia;Inter;Despesa;Conta / Débito;Efetivada;-1000,00
01/10/2026;Energia Casa Uruará;Moradia;Inter;Despesa;Conta / Débito;Efetivada;-500,00
01/10/2026;Alimentação familia;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-500,00
01/10/2026;Hotel;Gastos Fúteis;Inter;Despesa;Conta / Débito;Efetivada;-92,00
29/09/2026;Brasil Paralelo;Assinaturas;Nubank;Despesa;Cartão de Crédito;Prevista;-32,50
29/09/2026;Corte de cabelo;Cuidados pessoais;Inter;Despesa;Conta / Débito;Efetivada;-30,00
29/09/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-12,40
29/09/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-11,10
29/09/2026;Supermercado Guerrerao;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-165,63
29/09/2026;jogo;Lazer;Inter;Despesa;Conta / Débito;Efetivada;-27,99
28/09/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-4,80
28/09/2026;Perfume Oboticare;Compras;Inter;Despesa;Conta / Débito;Efetivada;-188,92
28/09/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-7,70
28/09/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-13,30
28/09/2026;Pacote de Tarifas;Impostos e taxas;Banpara;Despesa;Conta / Débito;Efetivada;-26,25
28/09/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-14,15
28/09/2026;Hotel;Gastos Fúteis;Inter;Despesa;Conta / Débito;Efetivada;-55,00
28/09/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-5,00
28/09/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-16,00
28/09/2026;Boliche;Gastos Fúteis;Inter;Despesa;Conta / Débito;Efetivada;-30,00
28/09/2026;Boliche;Gastos Fúteis;Inter;Despesa;Conta / Débito;Efetivada;-88,00
28/09/2026;Lanche;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-34,00
27/09/2026;99;Sem Rastreio;Inter;Despesa;Conta / Débito;Efetivada;-12,50
27/09/2026;Cafe da manhã Pm;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-12,00
27/09/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-9,20
26/09/2026;uber Brasil;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-20,00
26/09/2026;Janta Pm;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-25,00
26/09/2026;Lider;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-93,55
26/09/2026;Mix Importado;Compras;Inter;Despesa;Conta / Débito;Efetivada;-100,00
25/09/2026;Magalu;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-75,99
25/09/2026;Janta Pm;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-20,00
25/09/2026;Lanche;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-8,98
24/09/2026;Transferência: Banpara ➔ Inter;Transferência entre Contas;Banpara -> Inter;Transferência;Transferência;Efetivada;0,00
24/09/2026;Tarifas;Impostos e taxas;Inter;Despesa;Conta / Débito;Efetivada;-1,90
24/09/2026;Reserva de Emergência;Reserva de Emergência;Banpara;Despesa;Conta / Débito;Efetivada;-100,00
24/09/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-32,50
24/09/2026;Mc donalt;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-58,90
24/09/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-11,50
24/09/2026;Salário Gov;Salário;Banpara;Receita;Conta / Débito;Efetivada;4784,00
23/09/2026;Primer;Assinaturas;Nubank;Despesa;Cartão de Crédito;Prevista;-29,99
23/09/2026;Hotel;Gastos Fúteis;Banpara P;Despesa;Conta / Débito;Efetivada;-70,00
23/09/2026;Janta Pm;Alimentação;Banpara P;Despesa;Conta / Débito;Efetivada;-24,00
21/09/2026;99;Transporte;Banpara P;Despesa;Conta / Débito;Efetivada;-12,50
21/09/2026;Supermercado Guerrerao;Alimentação;Banpara P;Despesa;Conta / Débito;Efetivada;-40,80
19/09/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-8,80
18/09/2026;Cafe da manhã;Alimentação;Banpara P;Despesa;Conta / Débito;Efetivada;-52,00
17/09/2026;Hotel;Gastos Fúteis;Banpara P;Despesa;Conta / Débito;Efetivada;-80,00
16/09/2026;Lanche;Alimentação;Banpara P;Despesa;Conta / Débito;Efetivada;-39,80
16/09/2026;99;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-7,00
16/09/2026;Transferência: Inter ➔ Nubank;Transferências;Inter -> Nubank;Transferência;Transferência;Efetivada;0,00
15/09/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-11,70
15/09/2026;Rendimento BBDC4;Investimentos;Inter;Receita;Conta / Débito;Efetivada;1,60
14/09/2026;Boliche;Gastos Fúteis;Inter;Despesa;Conta / Débito;Efetivada;-40,00
14/09/2026;Vitrine;Gastos Fúteis;Inter;Despesa;Conta / Débito;Efetivada;-62,33
14/09/2026;Vitrine;Gastos Fúteis;Inter;Despesa;Conta / Débito;Efetivada;-30,00
13/09/2026;uber Brasil;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-20,00
13/09/2026;Katedral;Gastos Fúteis;Inter;Despesa;Conta / Débito;Efetivada;-93,50
13/09/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-13,60
11/09/2026;Revit;Assinaturas;Nubank;Despesa;Cartão de Crédito;Prevista;-32,00
11/09/2026;Supermercado Guerrerao;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-56,17
11/09/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-10,10
11/09/2026;Lanche;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-24,50
11/09/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-9,70
11/09/2026;Lanche CFAP;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-16,00
10/09/2026;Supermercado Guerrerao;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-31,57
10/09/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-30,00
09/09/2026;Janta Pm;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-20,00
09/09/2026;Padaria Guerrerao;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-7,17
08/09/2026;Transferência: Inter ➔ Nubank;Transferências;Inter -> Nubank;Transferência;Transferência;Efetivada;0,00
08/09/2026;Cafe da manhã Pm;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-8,00
08/09/2026;Janta Pm;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-20,00
08/09/2026;Quitação de débitos Santander;Dívidas e obrigações;Nubank;Despesa;Conta / Débito;Efetivada;-53,34
08/09/2026;Quitação de débitos Will;Dívidas e obrigações;Inter;Despesa;Conta / Débito;Efetivada;-107,30
07/09/2026;99;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-11,30
07/09/2026;99;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-9,70
07/09/2026;Cafe da manhã Pm;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-12,50
07/09/2026;Lanche Margalhos;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-50,00
06/09/2026;Katedral;Gastos Fúteis;Inter;Despesa;Conta / Débito;Efetivada;-42,00
06/09/2026;Katedral;Gastos Fúteis;Inter;Despesa;Conta / Débito;Efetivada;-41,00
06/09/2026;99;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-15,20
06/09/2026;99;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-12,20
06/09/2026;uber Brasil;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-12,00
06/09/2026;99;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-10,10
05/09/2026;uber Brasil;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-8,60
05/09/2026;99;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-11,30
05/09/2026;Supermercado Guerrerao;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-70,08
05/09/2026;99;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-10,20
05/09/2026;Katedral;Gastos Fúteis;Inter;Despesa;Conta / Débito;Efetivada;-77,00
04/09/2026;99;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-5,10
04/09/2026;99;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-4,80
02/09/2026;Cafe da manhã Pm;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-13,00
02/09/2026;lojas Impacto;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-52,99
02/09/2026;Supermercado Guerrerao;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-202,18
01/09/2026;Feira do livro;Educação;Inter;Despesa;Conta / Débito;Efetivada;-100,00
01/09/2026;99;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-9,20
01/09/2026;Coxinha;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-49,00
01/09/2026;EPI Cecília;Gatos variados;Nubank;Despesa;Conta / Débito;Efetivada;-90,00
01/09/2026;Fatura nubank;Dívidas e obrigações;Nubank;Despesa;Conta / Débito;Efetivada;-452,60
01/09/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-7,82
01/09/2026;2 água;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-12,00
01/09/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-4,40
01/09/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-11,50
01/09/2026;uber Brasil;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-16,70
01/09/2026;LAVANDERIA;Moradia;Inter;Despesa;Conta / Débito;Efetivada;-26,00
01/09/2026;Poupança;Salário;Banpara P;Receita;Conta / Débito;Efetivada;400,00
01/09/2026;Aplicação: BTC;Investimentos;Inter;Despesa;Conta / Débito;Efetivada;-200,00
01/09/2026;Aplicação: cofrinho itau;Investimentos;Inter;Despesa;Conta / Débito;Efetivada;-189,00
01/09/2026;RENATA REZENDE CARVALHO DE ALMEIDA;Moradia;Inter;Despesa;Conta / Débito;Efetivada;-2000,00
01/09/2026;Transferência: Banpara ➔ Inter;Transferência entre Contas;Banpara -> Inter;Transferência;Transferência;Efetivada;0,00
01/09/2026;Poupança Banpara;Transferência entre Contas;Banpara -> Destino;Transferência;Transferência;Efetivada;0,00
31/08/2026;Água mineral;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-5,50
31/08/2026;uber Brasil;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-11,80
31/08/2026;uber Brasil;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-14,94
31/08/2026;uber Brasil;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-18,98
31/08/2026;Cafe da manhã;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-28,00
31/08/2026;Transferência: Inter ➔ Nubank;Transferência entre Contas;Inter -> Nubank;Transferência;Transferência;Efetivada;0,00
31/08/2026;uber Brasil;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-15,93
31/08/2026;Feira do livro;Educação;Inter;Despesa;Conta / Débito;Efetivada;-30,00
31/08/2026;Almoço;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-66,00
31/08/2026;Feira do livro;Educação;Inter;Despesa;Conta / Débito;Efetivada;-50,00
30/08/2026;Almoço;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-105,00
30/08/2026;99 Hangares;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-5,70
30/08/2026;99 praça Brasil;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-5,97
30/08/2026;Água mineral;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-8,00
30/08/2026;Bolos;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-60,00
30/08/2026;Mix Mateus;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-28,48
29/08/2026;Hotel;Gatos variados;Inter;Despesa;Conta / Débito;Efetivada;-120,00
29/08/2026;Drogasil;Saúde;Inter;Despesa;Conta / Débito;Efetivada;-40,29
29/08/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-1,32
29/08/2026;Americanas;Cuidados pessoais;Inter;Despesa;Conta / Débito;Efetivada;-13,98
29/08/2026;Burg king;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-36,98
29/08/2026;99 shopping Boulevard;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-16,00
29/08/2026;99;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-13,30
29/08/2026;Restaurante Moju;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-64,41
29/08/2026;Traident;Gatos variados;Inter;Despesa;Conta / Débito;Efetivada;-8,00
29/08/2026;Cafe da manhã;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-18,00
29/08/2026;Brasil Paralelo;Assinaturas;Nubank;Despesa;Cartão de Crédito;Prevista;-32,50
29/08/2026;uber L;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-10,00
28/08/2026;Parafusos;Moradia;Inter;Despesa;Conta / Débito;Efetivada;-5,00
28/08/2026;Cafe da manhã;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-12,00
28/08/2026;Combustível;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-50,00
28/08/2026;Compra de Ativo: CDBITAU - R.E;Investimentos;INVESTIMENTO;Despesa;Conta / Débito;Efetivada;-200,00
28/08/2026;Salário Gov;Salário;Banpara;Receita;Conta / Débito;Efetivada;5218,64
27/08/2026;mr.shake;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-44,80
27/08/2026;Pastéis;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-58,00
27/08/2026;Passagem para Belém;Lazer;Inter;Despesa;Conta / Débito;Efetivada;-463,99
26/08/2026;Anderson Macedo Santos;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-17,00
25/08/2026;Cabeleireiro;Cuidados pessoais;Inter;Despesa;Conta / Débito;Efetivada;-55,00
25/08/2026;Anderson Macedo Santos;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-10,00
25/08/2026;Magalu;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-75,99
24/08/2026;Romario Materiais De Construcao;Moradia;Inter;Despesa;Conta / Débito;Efetivada;-20,00
24/08/2026;Anderson Macedo Santos;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-13,00
23/08/2026;Compra de Ativo: CDBITAU - R.E;Investimentos;INVESTIMENTO;Despesa;Conta / Débito;Efetivada;-290,00
23/08/2026;Seguro Cartão Protegido/plano Standard;Impostos e taxas;Inter;Despesa;Conta / Débito;Efetivada;-1,90
23/08/2026;Investimento Itau;Investimentos;Inter;Despesa;Conta / Débito;Efetivada;-300,00
23/08/2026;Anderson Macedo Santos;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-6,00
22/08/2026;Mix Goias Atacado;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-55,00
22/08/2026;Auto Posto Uruara;Transporte;Inter;Despesa;Conta / Débito;Efetivada;-100,00
22/08/2026;ANDERSON MACEDO SANTOS;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-15,00
21/08/2026;Elias Ferreira - NU PAGAMENTOS;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-35,00
20/08/2026;PANIFICADORA AURORA;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-6,00
19/08/2026;MARIA EDUARDA GONCALVES COSTA;Família;Nubank;Despesa;Conta / Débito;Efetivada;-100,00
19/08/2026;SOLANGE CARVALHO DA SILVA;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-11,75
18/08/2026;RENATA REZENDE CARVALHO DE ALMEIDA;Reembolsos;Nubank;Receita;Conta / Débito;Efetivada;72,00
18/08/2026;PAPELARIA E GRAFICA AMAZONIA;Supermercado;Nubank;Despesa;Conta / Débito;Efetivada;-20,00
17/08/2026;Daniel Kennedy Reis Vieira;Transferência entre Contas;Inter -> Nubank;Transferência;Transferência;Efetivada;0,00
17/08/2026;A Borges Materiais De Construcao Ltda;Moradia;Inter;Despesa;Conta / Débito;Efetivada;-32,00
17/08/2026;Anderson Macedo Santos;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-6,00
17/08/2026;Débito em conta;Moradia;Nubank;Despesa;Conta / Débito;Efetivada;-20,00
17/08/2026;BANCO INTER S A Boleto;Dívidas e obrigações;Nubank;Despesa;Conta / Débito;Efetivada;-55,93
16/08/2026;Anderson Macedo Santos;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-4,00
15/08/2026;Edmilson Lopes;Sem Rastreio;Inter;Despesa;Conta / Débito;Efetivada;-50,00
15/08/2026;Anderson Macedo Santos;Alimentação;Inter;Despesa;Conta / Débito;Efetivada;-19,00
14/08/2026;Compra de Ativo: CDBITAU - R.E;Investimentos;INVESTIMENTO;Despesa;Conta / Débito;Efetivada;-60,00
14/08/2026;Compra de Ativo: CDBITAU - R.E;Investimentos;INVESTIMENTO;Despesa;Conta / Débito;Efetivada;-60,00
14/08/2026;Compra de Ativo: CDBITAU - R.E;Investimentos;INVESTIMENTO;Despesa;Conta / Débito;Efetivada;-150,00
14/08/2026;Compra de Ativo: CDBITAU - R.E;Investimentos;INVESTIMENTO;Despesa;Conta / Débito;Efetivada;-30,00
14/08/2026;Mix Goias Atacado;Supermercado;Inter;Despesa;Conta / Débito;Efetivada;-10,00
14/08/2026;Daniel Kennedy Reis Vieira;Investimentos;Inter;Despesa;Conta / Débito;Efetivada;-300,00
13/08/2026;BIANCA LIRA FRANCHI;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-50,00
13/08/2026;ANDERSON MACEDO SANTOS;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-12,00
11/08/2026;Revit;Assinaturas;Nubank;Despesa;Cartão de Crédito;Prevista;-32,00
11/08/2026;SMS BANPARA;Impostos e taxas;Banpara;Despesa;Conta / Débito;Efetivada;-0,50
11/08/2026;PIX Marketplace - MERCADO PAGO;Supermercado;Nubank;Despesa;Conta / Débito;Efetivada;-309,05
11/08/2026;URUARA COMERCIO DE PETROLEO;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-50,00
11/08/2026;Wellington de Oliveira Dos Reis Toledo;Supermercado;Nubank;Despesa;Conta / Débito;Efetivada;-3,99
10/08/2026;REMUN CONTA+ - REMUNERACAO CONTA+;Salário;Banpara;Receita;Conta / Débito;Efetivada;0,03
10/08/2026;PAGTO PIX EXTERNO DANIEL KENNEDY REIS VIEIRA;Transferência entre Contas;Banpara -> Inter;Transferência;Transferência;Efetivada;0,00
09/08/2026;ANDERSON MACEDO SANTOS;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-9,00
07/08/2026;SEGURO PREST - SEGURO PRESTAMISTA;Impostos e taxas;Banpara;Despesa;Conta / Débito;Efetivada;-3,28
07/08/2026;ANDERSON MACEDO SANTOS;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-16,00
06/08/2026;ANDERSON MACEDO SANTOS;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-16,50
06/08/2026;BANCO SANTANDER S/A;Dívidas e obrigações;Nubank;Despesa;Conta / Débito;Efetivada;-54,41
05/08/2026;SMS BANPARA;Impostos e taxas;Banpara;Despesa;Conta / Débito;Efetivada;-0,50
05/08/2026;SMS BANPARA;Impostos e taxas;Banpara;Despesa;Conta / Débito;Efetivada;-0,50
05/08/2026;SMS BANPARA;Impostos e taxas;Banpara;Despesa;Conta / Débito;Efetivada;-0,50
05/08/2026;Carlos Eduardo Rezende de Almeida;Transferência entre Contas;Nubank;Despesa;Conta / Débito;Efetivada;-250,00
05/08/2026;JOAO SOARES LIMA;Sem Rastreio;Nubank;Despesa;Conta / Débito;Efetivada;-20,00
05/08/2026;PAULISTA ALEXANDRE DOS SANTOS A;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-114,96
04/08/2026;PAGTO PIX EXTERNO DANIEL KENNEDY REIS VIEIRA;Transferência entre Contas;Banpara -> Nubank;Transferência;Transferência;Efetivada;0,00
04/08/2026;SMS BANPARA;Impostos e taxas;Banpara;Despesa;Conta / Débito;Efetivada;-0,50
04/08/2026;SMS BANPARA;Impostos e taxas;Banpara;Despesa;Conta / Débito;Efetivada;-0,50
04/08/2026;SMS BANPARA;Impostos e taxas;Banpara;Despesa;Conta / Débito;Efetivada;-0,50
04/08/2026;REMUN CONTA+ - REMUNERACAO CONTA+;Salário;Banpara;Receita;Conta / Débito;Efetivada;0,01
04/08/2026;POSTO NOVO BREU II LTDA;Transporte;Banpara;Despesa;Conta / Débito;Efetivada;-200,00
04/08/2026;N E N BARROS LTDA;Alimentação;Banpara;Despesa;Conta / Débito;Efetivada;-100,00
04/08/2026;AUTO POSTO LIRA;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-200,11
04/08/2026;POSTO CASTANHEIRA II;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-50,00
04/08/2026;Energia - Pablo Santos do Nascimento;Moradia;Nubank;Despesa;Conta / Débito;Efetivada;-234,61
04/08/2026;ROTA DO PARA;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-12,00
03/08/2026;REMUN CONTA+ - REMUNERACAO CONTA+;Salário;Banpara;Receita;Conta / Débito;Efetivada;0,01
03/08/2026;SEGURO PREST - SEGURO PRESTAMISTA;Impostos e taxas;Banpara;Despesa;Conta / Débito;Efetivada;-4,90
03/08/2026;SMS BANPARA;Impostos e taxas;Banpara;Despesa;Conta / Débito;Efetivada;-0,50
03/08/2026;HOT DO MARINALDO B DE LIMA;Alimentação;Banpara;Despesa;Conta / Débito;Efetivada;-188,00
03/08/2026;POSTO UBN LTDA;Transporte;Banpara;Despesa;Conta / Débito;Efetivada;-244,80
03/08/2026;CARMO MODA MASCULINA LTDA;Compras;Banpara;Despesa;Conta / Débito;Efetivada;-179,97
03/08/2026;Prov Juros S/capital 3 BBDC4;Renda extra;Inter;Receita;Conta / Débito;Efetivada;0,05
03/08/2026;Película;Compras;Nubank;Despesa;Conta / Débito;Efetivada;-40,00
03/08/2026;ASSAI ATACADISTA LJ118;Supermercado;Nubank;Despesa;Conta / Débito;Efetivada;-222,89
03/08/2026;MP *PANI;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-21,40
03/08/2026;Dona Pipi Supermarket;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-15,00
02/08/2026;lojas Impacto;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-52,99
02/08/2026;SR. FORNERIA PIZZAS;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-132,49
02/08/2026;CONSORCIO SHOPPING CENTER BOSQUE GRAO PARA;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-14,00
02/08/2026;CHEIRIN BAO GRAO;Alimentação;Nubank;Despesa;Conta / Débito;Efetivada;-96,36
02/08/2026;PELÍCULA E CAPINHA - TELEFONICA BRASIL;Compras;Nubank;Despesa;Conta / Débito;Efetivada;-75,05
02/08/2026;ZAMP S.A.;Sem Rastreio;Nubank;Despesa;Conta / Débito;Efetivada;-33,90
01/08/2026;pagamento entrada celular Rezende Carvalho de Almeida;Compras;Nubank;Despesa;Conta / Débito;Efetivada;-1368,00
01/08/2026;FROES BRINQUEDOS PN;Lazer;Nubank;Despesa;Conta / Débito;Efetivada;-120,00
01/08/2026;POSTO UBN;Transporte;Nubank;Despesa;Conta / Débito;Efetivada;-100,00
01/08/2026;PAGUEVELOZ;Sem Rastreio;Nubank;Despesa;Conta / Débito;Efetivada;-107,30
31/07/2026;Saldo anterior;Salário;Banpara;Receita;Conta / Débito;Efetivada;4258,25
31/07/2026;Saldo anterior;Salário;Nubank;Receita;Conta / Débito;Efetivada;2413,65
29/07/2026;Brasil Paralelo;Assinaturas;Nubank;Despesa;Cartão de Crédito;Prevista;-32,50
02/07/2026;lojas Impacto;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-52,99
29/06/2026;Brasil Paralelo;Assinaturas;Nubank;Despesa;Cartão de Crédito;Prevista;-32,50
02/06/2026;lojas Impacto;Compras;Nubank;Despesa;Cartão de Crédito;Prevista;-52,99`;

const parsed = parseFinancyCsv(RAW_FINANCY_CSV);

export const FINANCY_ACCOUNTS = parsed.accounts;
export const FINANCY_TRANSACTIONS = parsed.transactions;

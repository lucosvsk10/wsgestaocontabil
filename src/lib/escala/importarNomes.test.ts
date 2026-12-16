import { describe, expect, it } from 'vitest';
import { extrairDeLinhas, extrairDeLista, extrairDeTexto, nomeProprio, pareceNome } from './importarNomes';

describe('importar nomes da equipe', () => {
  it('reconhece nomes de pessoa e descarta cabeçalhos', () => {
    expect(pareceNome('MARIA JOSÉ DA SILVA')).toBe(true);
    expect(pareceNome('Relatório Espelho Ponto')).toBe(false);
    expect(pareceNome('CPF: 123.456.789-00')).toBe(false);
    expect(pareceNome('Total de horas')).toBe(false);
    expect(pareceNome('Ana')).toBe(false);
    expect(nomeProprio('JOÃO DOS SANTOS')).toBe('João dos Santos');
  });

  it('lê relatório de ponto com rótulos Nome e Cargo', () => {
    const texto = [
      'RELATÓRIO ESPELHO PONTO',
      'Empresa: MERCADINHO BOM PREÇO LTDA  CNPJ: 12.345.678/0001-90',
      'Nome: MARIA JOSÉ DA SILVA  CPF: 123.456.789-00',
      'Cargo: OPERADORA DE CAIXA  Admissão: 01/02/2024',
      'Seg - 01/12 08:00 12:00 13:00 17:24',
      'Nome: JOÃO PEDRO SANTOS  CPF: 987.654.321-00',
      'Cargo: REPOSITOR',
      'Nome: MARIA JOSÉ DA SILVA  CPF: 123.456.789-00',
    ].join('\n');
    expect(extrairDeTexto(texto)).toEqual([
      { nome: 'Maria José da Silva', funcao: 'Operadora de Caixa' },
      { nome: 'João Pedro Santos', funcao: 'Repositor' },
    ]);
  });

  it('aceita uma lista colada, com ou sem função', () => {
    const lista = '1. Ana Paula Lima - Vendedora\nCarlos Eduardo Souza; Caixa\nBeatriz Nunes\n\n';
    expect(extrairDeTexto(lista)).toEqual([
      { nome: 'Ana Paula Lima', funcao: 'Vendedora' },
      { nome: 'Carlos Eduardo Souza', funcao: 'Caixa' },
      { nome: 'Beatriz Nunes', funcao: '' },
    ]);
  });

  it('lê planilha pelo cabeçalho', () => {
    const linhas = [
      ['Relação de funcionários'],
      ['Matrícula', 'Nome do funcionário', 'Cargo'],
      [1, 'PAULO HENRIQUE ALVES', 'GERENTE'],
      [2, 'LUANA COSTA', 'VENDEDORA'],
      [3, '', ''],
    ];
    expect(extrairDeLinhas(linhas)).toEqual([
      { nome: 'Paulo Henrique Alves', funcao: 'Gerente' },
      { nome: 'Luana Costa', funcao: 'Vendedora' },
    ]);
  });
});

describe('extrairDeLista', () => {
  it('aceita nome sozinho e função depois de / - ; , ou entre parênteses', () => {
    const r = extrairDeLista('Maria/empregada\nJoão - Caixa\n3. Ana Lima; Vendedora\nPedro (repositor)\nBia\nCarlos Souza, gerente\nJosé-Maria');
    expect(r).toEqual([
      { nome: 'Maria', funcao: 'Empregada' },
      { nome: 'João', funcao: 'Caixa' },
      { nome: 'Ana Lima', funcao: 'Vendedora' },
      { nome: 'Pedro', funcao: 'Repositor' },
      { nome: 'Bia', funcao: '' },
      { nome: 'Carlos Souza', funcao: 'Gerente' },
      { nome: 'José-maria', funcao: '' },
    ]);
  });
});

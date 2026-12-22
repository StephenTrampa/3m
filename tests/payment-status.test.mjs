import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import ts from 'typescript'
const source = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
const file = ts.createSourceFile('App.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
const names = ['isInvoicePaidLate','isInvoiceOpenForPayment','isInvoiceOverdue','isInvoiceWaitingForSend','getInvoiceRowBgClass','getInvoiceStatusLabel']
const snippets = file.statements.filter(node => ts.isFunctionDeclaration(node) && names.includes(node.name?.text)).map(node => node.getText(file))
assert.equal(snippets.length, names.length)
const code = ts.transpileModule(snippets.join('\n'), {compilerOptions: {target: ts.ScriptTarget.ES2022}}).outputText
const logic = new Function('todayInput','statusLabels',`${code}\nreturn { ${names.join(',')} }`)(()=>'2026-12-22',{draft:'Koncept',issued:'Odesláno',paid:'Zaplaceno',cancelled:'Storno',overdue:'Po splatnosti'})
const invoice = {status:'issued',due_date:'2026-07-17',paid_at:null,exported_at:'2026-07-01'}
test('neuhrazený Klíma je po splatnosti',()=>{assert.equal(logic.getInvoiceStatusLabel(invoice),'Po splatnosti'); assert.equal(logic.getInvoiceRowBgClass(invoice),'invoice-row-overdue')})
test('uhrazená pozdě zůstává zelená s pruhem',()=>{const late={...invoice,status:'paid',paid_at:'2026-07-18'};assert.equal(logic.getInvoiceStatusLabel(late),'Zaplaceno');assert.equal(logic.getInvoiceRowBgClass(late),'invoice-row-paid invoice-paid-late');assert.equal(logic.isInvoiceOverdue(late),false)})
test('platba v den splatnosti je včas',()=>{const paid={...invoice,status:'paid',paid_at:'2026-07-17'};assert.equal(logic.getInvoiceRowBgClass(paid),'invoice-row-paid')})
test('neznámé datum úhrady není automaticky pozdní',()=>assert.equal(logic.isInvoicePaidLate({...invoice,status:'paid'}),false))
test('exportovaný koncept čeká na odeslání, nikoliv na platbu',()=>{const draft={...invoice,status:'draft'};assert.equal(logic.getInvoiceStatusLabel(draft),'Připraveno');assert.equal(logic.isInvoiceOverdue(draft),false)})
test('storno a koncept nejsou po splatnosti',()=>{assert.equal(logic.isInvoiceOverdue({...invoice,status:'cancelled'}),false);assert.equal(logic.isInvoiceOverdue({...invoice,status:'draft'}),false)})

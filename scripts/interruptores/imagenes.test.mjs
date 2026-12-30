// Las fotos públicas de QA y de producción van a carpetas distintas de Cloudinary (src/one/imagenes.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { carpetaPublica } from '../../src/one/imagenes.ts'

test('solo el proyecto de producción escribe en publico-prod', () => {
  assert.equal(carpetaPublica('tunay-wasi', 'one_pagos'), 'publico-prod/one_pagos')
  for (const p of ['alpaso-app', 'demo-tunay', '', undefined]) assert.equal(carpetaPublica(p, 'one_productos/u1'), 'publico-qa/one_productos/u1')
})

test('nadie sube a Cloudinary por fuera de subirFotoPublica', () => {
  const archivos = execFileSync('git', ['ls-files', 'src/one'], { encoding: 'utf8' }).split('\n').filter(f => /\.tsx?$/.test(f))
  assert.deepEqual(archivos.filter(f => readFileSync(f, 'utf8').includes("'upload_preset'")), ['src/one/imagenes.ts'])
})

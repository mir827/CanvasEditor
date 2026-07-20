import { expect, test } from '@playwright/test'

test('desktop editing, persistence, history, and PNG export', async ({ page }) => {
  await page.goto('/CanvasEditor/')

  const canvas = page.locator('.canvas')
  await expect(canvas).toBeVisible()
  await expect(page.locator('.canvas-layer')).toHaveCount(8)

  await page.getByRole('button', { name: 'Text' }).click()
  await expect(page.locator('.canvas-layer')).toHaveCount(9)

  await page.locator('textarea').fill('Edited headline')
  const stage = page.getByLabel('Canvas stage')
  await expect(stage.getByText('Edited headline')).toBeVisible()

  await page.getByRole('button', { name: 'Save' }).click()
  const saved = await page.evaluate(() => window.localStorage.getItem('canvas-editor-document'))
  expect(saved).toContain('Edited headline')

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(stage.getByText('Edited headline')).toBeHidden()

  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(stage.getByText('Edited headline')).toBeVisible()

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'PNG' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/\.png$/)
})

test('mobile workspace keeps the canvas and controls reachable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/CanvasEditor/')

  const canvas = page.locator('.canvas')
  await expect(canvas).toBeVisible()
  const box = await canvas.boundingBox()
  expect(box?.width).toBeLessThanOrEqual(390)

  await expect(page.getByRole('button', { name: 'Text' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'PNG' })).toBeVisible()

  const pageOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(pageOverflow).toBeLessThanOrEqual(2)
})

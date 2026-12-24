import { nameLimit, playerName } from '../core/PlayerProfile'
import { runtimeAPI } from './Runtime'

// Only mount an editor while typing. The game owns the visible field on both rendering paths.
export class NameInput {
  private field: HTMLInputElement
  private native: (e: { value: string }) => void
  private api = runtimeAPI()
  constructor(private changed: (value: string) => void) {}
  get open() {
    return !!(this.field || this.native)
  }
  begin(name: string) {
    if (this.open) return
    const api = this.api
    if (api?.showKeyboard && api.onKeyboardComplete) {
      const finish = (e: { value: string }) => {
        if (this.native !== finish) return
        this.detach()
        this.changed(playerName(e?.value ?? name))
      }
      this.native = finish
      api.onKeyboardConfirm?.(finish)
      api.onKeyboardComplete(finish)
      api.showKeyboard({
        defaultValue: name,
        maxLength: nameLimit,
        multiple: false,
        confirmHold: false,
        confirmType: 'done',
        fail: () => finish({ value: name }),
      })
      return
    }
    if (typeof document === 'undefined' || !document.body) return
    const el = (this.field = document.createElement('input'))
    el.type = 'text'
    el.autocomplete = 'off'
    el.spellcheck = false
    el.setAttribute('aria-label', 'Username')
    el.setAttribute('enterkeyhint', 'done')
    el.value = name
    el.style.cssText =
      'position:fixed;z-index:10001;box-sizing:border-box;outline:none;appearance:none;border:0;background:#fffef6;color:#123f63;text-align:center;font:bold 18px Arial,sans-serif;padding:0;margin:0;user-select:text;touch-action:manipulation'
    document.body.appendChild(el)
    const limit = () => {
      const chars = Array.from(el.value)
      if (chars.length > nameLimit) el.value = chars.slice(0, nameLimit).join('')
    }
    el.oninput = (e) => {
      if (!(e as InputEvent).isComposing) limit()
    }
    el.addEventListener('compositionend', limit)
    el.onkeydown = (e) => {
      if (e.key === 'Escape' && e.isComposing) e.stopPropagation()
      if (e.isComposing) return
      if (e.key === 'Enter' || e.key === 'Escape') {
        e.stopPropagation()
        e.preventDefault()
        if (e.key === 'Escape') el.value = name
        this.finish()
      }
    }
    el.onblur = () => this.finish()
  }
  position(root: Laya.Sprite, stage: Laya.Sprite, x: number, y: number) {
    const el = this.field
    if (!el) return
    const sx = innerWidth / stage.width,
      sy = innerHeight / stage.height
    const width = 392 * root.scaleX * sx,
      height = 66 * root.scaleY * sy
    const style = el.style
    style.left = (root.x + x * root.scaleX) * sx - width / 2 + 'px'
    style.top = (root.y + y * root.scaleY) * sy - height / 2 + 'px'
    style.width = width + 'px'
    style.height = height + 'px'
    style.fontSize = Math.max(16, 36 * root.scaleX * sx) + 'px'
  }
  focus() {
    this.field?.focus({ preventScroll: true })
    this.field?.select()
  }
  private detach() {
    if (this.native) {
      const cb = this.native
      this.native = null
      this.api.offKeyboardConfirm?.(cb)
      this.api.offKeyboardComplete?.(cb)
    }
    if (this.field) {
      this.field.onblur = null
      this.field.remove()
      this.field = null
    }
  }
  finish() {
    if (this.field) {
      const value = playerName(this.field.value)
      this.detach()
      this.changed(value)
    } else if (this.native) this.api.hideKeyboard?.({})
  }
  dispose() {
    const native = this.native
    this.detach()
    if (native) this.api.hideKeyboard?.({})
  }
}

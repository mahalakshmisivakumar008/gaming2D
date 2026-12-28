// Keyboard input manager
export class InputManager {
  constructor() {
    this.keys = new Set();
    this.pressedOnce = new Set();

    this._onKeyDown = (e) => {
      const code = e.code;
      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }
      if (!this.keys.has(code)) {
        this.pressedOnce.add(code);
      }
      this.keys.add(code);
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this._onBlur = () => {
      this.keys.clear();
      this.pressedOnce.clear();
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  isDown(code) {
    return this.keys.has(code);
  }

  wasPressed(code) {
    return this.pressedOnce.has(code);
  }

  endFrame() {
    this.pressedOnce.clear();
  }

  get throttle() {
    return (this.isDown('ArrowUp') || this.isDown('KeyW') ? 1 : 0) -
           (this.isDown('ArrowDown') || this.isDown('KeyS') ? 1 : 0);
  }

  get steer() {
    return (this.isDown('ArrowRight') || this.isDown('KeyD') ? 1 : 0) -
           (this.isDown('ArrowLeft') || this.isDown('KeyA') ? 1 : 0);
  }

  get freezeHeld() {
    return this.isDown('Space');
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }
}

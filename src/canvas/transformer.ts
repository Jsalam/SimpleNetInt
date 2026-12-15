/**
 * This example uses glmatrix.js to perform efficient matrix operations. See http://glmatrix.net/
 */
import * as glMatrix from "gl-matrix";
import { mat2d, vec2 } from "gl-matrix";
import { Vector } from "p5";
import { VCluster } from "../visualElements/vCluster";
import { CustomEvent } from "../types";
import { Canvas } from "./canvas";
import { VNode } from "../visualElements/vNode";

export interface TransformerInit {
  matrixComponents?: string;
  scaleFactor?: number;
}

export interface ViewportState {
  matrix: mat2d;
  minScale: number;
  maxScale: number;
}

export class Transformer {
  vCluster: VCluster;
  transform: mat2d;
  invert: mat2d;
  scaleFactor: number;
  transformed: boolean;
  active: boolean;
  needsUpdate: boolean;
  private pushedVCluster: VCluster | null = null;

  constructor(vCluster: VCluster) {
    // The cluster this transformer is associated with
    this.vCluster = vCluster;

    // The transformation matrix
    this.transform = glMatrix.mat2d.create();

    // The inverse transformation matrix
    this.invert = glMatrix.mat2d.create();

    // the current scale factor
    this.scaleFactor = 1;

    // whether or not this matrix is different than the identity matrix
    this.transformed = false;

    // whether or not this matrix has been active for transformations
    this.active = true;

    // whether the transform matrix has changed since last push
    this.needsUpdate = false;
  }

  // Observing to Canvas
  fromCanvas(data: CustomEvent) {
    let handled = false;
    // MouseEvents
    if (data.event instanceof MouseEvent) {
      if (data.type == "mouseclick") {
      }
      if (data.type == "mouseup") {
      }
      if (data.type == "mousedown") {
      }
      if (data.type == "mousedrag") {
      }
      if (data.type == "mousemove") {
      }
      if (data.type == "mousewheel") {
      }
      // Keyboard events
    } else if (data.event instanceof KeyboardEvent) {
      if (data.type == "keydown") {
        // This is not needed anymore. The activivation is made with the mouse selecting 
        // a dropdown option in the Space Settings menu. Dic 2026
        // if (data.event.key == this.vCluster.cluster.id) {
        //   this.active = !this.active;
        //   handled = true;
        // }
      }
      if (data.type == "keyup") {
      }
    }
    return handled;
  }

  pushVCluster(vCluster?: VCluster) {
    if (!this.needsUpdate) return;

    //  if (this.active) {
    let vC = vCluster;
    // if missing parameter
    if (!vC) vC = this.vCluster;

    for (let i = 0; i < vC.vNodes.length; i++) {
      let vN: VNode = vC.vNodes[i];
      // A VNode can belong to multiple VClusters, but it only transforms with its current "parent"
      if (vN.parentVCluster != null && vN.parentVCluster !== vC) {
        continue;
      }
      let tmp: number[] = [];
      glMatrix.vec2.transformMat2d(tmp as vec2, [vN.pos!.x, vN.pos!.y], this.invert);
      glMatrix.vec2.transformMat2d(tmp as vec2, tmp as vec2, this.transform);
       vN.pos!.set(tmp);
      vN.transformed = this.transformed;
    }

    this._getInvert();
    this.needsUpdate = false;
    this.pushedVCluster = vC;
  }

  popVCluster(vCluster?: VCluster) {

    let vC = vCluster;
    // if missing parameter
    if (!vC) vC = this.vCluster;

    // Only undo a cluster transform that was applied by the matching push.
    if (this.pushedVCluster !== vC) return;

    for (let i = 0; i < vC.vNodes.length; i++) {
      let vN = vC.vNodes[i];
      let tmp: number[] = [];
      glMatrix.vec2.transformMat2d(tmp as vec2, [vN.pos!.x, vN.pos!.y], this.invert);
       vN.pos!.set(tmp);
    }
     this.pushedVCluster = null;
  }

  /** Applies the last computed tranformation to the given vectors */
  pushTo(p5vectors: Vector[]) {
    if (this.active) {
      for (let i = 0; i < p5vectors.length; i++) {
        let tmp: number[] = [];
        const vector = p5vectors[i];
        glMatrix.vec2.transformMat2d(tmp as vec2, [vector.x, vector.y], this.transform);
        vector.set(tmp);
      }
    }
  }

  /** Restores the given vectors to the invert of the transformation */
  popTo(p5vectors: Vector[]) {
    if (this.active) {
      for (let i = 0; i < p5vectors.length; i++) {
        const vector = p5vectors[i];
        let tmp: number[] = [];
        glMatrix.vec2.transformMat2d(tmp as vec2, [vector.x, vector.y], this.invert);
        vector.set(tmp);
      }
    }
  }

  /**
   * from: https://medium.com/@benjamin.botto/zooming-at-the-mouse-coordinates-with-affine-transformations-86e7312fd50b
   * Zoom the world by amount about position.
   * @param amount The amount to zoom (e.g. 1.1 to zoom in by 110%).
   * @param point The position to zoom about as a vec2.
   */
  zoom(amount: number, _point?: vec2) {
    let point = _point;

    if (!point) {
      // Point to scale about.
        point = glMatrix.vec2.fromValues(Canvas._mouse.x, Canvas._mouse.y);
      //point = glMatrix.vec2.fromValues(300, 300);
    }

    if (this.active) {
      // Translation matrix that moves the world such that the mouse point is at
      // the top of the canvas (where 0,0 would normally be).
      const toPoint = glMatrix.mat2d.fromTranslation(glMatrix.mat2d.create(), glMatrix.vec2.fromValues(-point[0], -point[1]));

      // Scale (zoom) matrix.
      const scale = glMatrix.mat2d.fromScaling(glMatrix.mat2d.create(), glMatrix.vec2.fromValues(amount, amount));

      // Translation matrix which translates the world back to where it started.
      const fromPoint = glMatrix.mat2d.fromTranslation(glMatrix.mat2d.create(), point);

      // The new world transformation matrix is:
      // fromPoint * scale * toPoint * worldTrans.
      // Matrix multiplication is _not_ commutative and operates right to left.
      glMatrix.mat2d.multiply(this.transform, toPoint, this.transform);
      glMatrix.mat2d.multiply(this.transform, scale, this.transform);
      glMatrix.mat2d.multiply(this.transform, fromPoint, this.transform);
      this.needsUpdate = true;

      // Get the scale factor from the resulting matrix
      this.scaleFactor = this.transform[3];

      // active Flag
      this.transformed = true;
    }
  }

  /** Private function to get the invert of current transform matrix */
  _getInvert() {
    glMatrix.mat2d.invert(this.invert, this.transform);
  }

  setActive(val: boolean) {
    this.active = val;
  }

  reset() {
    if (this.active) {
      this.transform = glMatrix.mat2d.create();
      this.scaleFactor = 1;
      this.active = true;
      this.transformed = false;
      this.needsUpdate = true;
    }
  }

  initFromDataValues(data: TransformerInit) {
    let rtn = false;

    if (data.matrixComponents) {
      let comp = JSON.parse(data.matrixComponents);
      glMatrix.mat2d.set(this.transform, comp[0], comp[1], comp[2], comp[3], comp[4], comp[5]);
      this._getInvert();
      this.transformed = true;
      rtn = true;
    }
    if (data.scaleFactor) {
      this.scaleFactor = data.scaleFactor;
      rtn = true;
    }
    return rtn;
  }

  /*********** THESE ARE COMING FROM GEMIINI. THEY ARE AN OPTION TO zoom() 
   ***********  Dec 12 2026
  */

  /**
   * Zooms a gl-matrix mat2d around a screen-space point (px, py).
   * Matrix composition: M_next = T(px, py) * S(s, s) * T(-px, -py) * M_prev
   */
  // zoomAtPoint(current: mat2d, px: number, py: number, zoomFactor: number, minScale = 0.1, maxScale = 20, out: mat2d = mat2d.create()): mat2d {
  //   const currentScale = Math.hypot(current[0], current[1]);
  //   const nextScale = currentScale * zoomFactor;

  //   const clampedFactor = nextScale < minScale ? minScale / currentScale : nextScale > maxScale ? maxScale / currentScale : zoomFactor;

  //   if (clampedFactor === 1) {
  //     return mat2d.copy(out, current);
  //   }

  //   const zoomStep = mat2d.create();
  //   mat2d.translate(zoomStep, zoomStep, [px, py]);
  //   mat2d.scale(zoomStep, zoomStep, [clampedFactor, clampedFactor]);
  //   mat2d.translate(zoomStep, zoomStep, [-px, -py]);

  //   return mat2d.multiply(out, zoomStep, current);
  // }

  /**
   * Pans a gl-matrix mat2d by a screen-space delta (dx, dy).
   * Pre-multiplies translation so panning tracks 1:1 with the cursor regardless of current zoom/rotation.
   * Matrix composition: M_next = T(dx, dy) * M_prev
   */
  // panBy(current: mat2d, dx: number, dy: number, out: mat2d = mat2d.create()): mat2d {
  //   if (out !== current) {
  //     mat2d.copy(out, current);
  //   }
  //   out[4] += dx;
  //   out[5] += dy;
  //   return out;
  // }

  /**
   * Converts screen/canvas coordinates to world coordinates using mat2d.
   */
  // screenToWorld(matrix: mat2d, screenX: number, screenY: number, out: vec2 = vec2.create()): vec2 {
  //   const inv = mat2d.invert(mat2d.create(), matrix);
  //   if (!inv) {
  //     return vec2.set(out, screenX, screenY);
  //   }
  //   return vec2.transformMat2d(out, [screenX, screenY], inv);
  // }

  /**
   * Attaches both wheel-to-zoom and pointer-drag panning to an HTMLCanvasElement.
   * Returns a cleanup function to remove all event listeners.
   */
  // attachPanZoom(
  //   canvas: HTMLCanvasElement,
  //   state: ViewportState,
  //   onTransformChange: (nextMatrix: mat2d) => void,
  //   options: {
  //     zoomIntensity?: number;
  //     panButton?: number; // 0 = left click, 1 = middle click, 2 = right click
  //   } = {},
  // ): () => void {
  //   const { zoomIntensity = 0.0015, panButton = 0 } = options;

  //   let isDragging = false;
  //   let lastX = 0;
  //   let lastY = 0;

  //   const getCanvasPoint = (clientX: number, clientY: number): [number, number] => {
  //     const rect = canvas.getBoundingClientRect();
  //     const scaleX = canvas.width / rect.width;
  //     const scaleY = canvas.height / rect.height;
  //     return [(clientX - rect.left) * scaleX, (clientY - rect.top) * scaleY];
  //   };

  //   const handleWheel = (event: WheelEvent) => {
  //     event.preventDefault();
  //     const [mouseX, mouseY] = getCanvasPoint(event.clientX, event.clientY);
  //     const zoomFactor = Math.exp(-event.deltaY * zoomIntensity);

  //     this.zoomAtPoint(state.matrix, mouseX, mouseY, zoomFactor, state.minScale, state.maxScale, state.matrix);

  //     onTransformChange(state.matrix);
  //   };

  //   const handlePointerDown = (event: PointerEvent) => {
  //     if (event.button !== panButton) return;
  //     isDragging = true;
  //     [lastX, lastY] = getCanvasPoint(event.clientX, event.clientY);
  //     canvas.setPointerCapture(event.pointerId);
  //   };

  //   const handlePointerMove = (event: PointerEvent) => {
  //     if (!isDragging) return;
  //     const [currentX, currentY] = getCanvasPoint(event.clientX, event.clientY);
  //     const dx = currentX - lastX;
  //     const dy = currentY - lastY;

  //     lastX = currentX;
  //     lastY = currentY;

  //     this.panBy(state.matrix, dx, dy, state.matrix);
  //     onTransformChange(state.matrix);
  //   };

  //   const stopDragging = (event: PointerEvent) => {
  //     if (!isDragging) return;
  //     isDragging = false;
  //     if (canvas.hasPointerCapture(event.pointerId)) {
  //       canvas.releasePointerCapture(event.pointerId);
  //     }
  //   };

  //   canvas.addEventListener("wheel", handleWheel, { passive: false });
  //   canvas.addEventListener("pointerdown", handlePointerDown);
  //   canvas.addEventListener("pointermove", handlePointerMove);
  //   canvas.addEventListener("pointerup", stopDragging);
  //   canvas.addEventListener("pointercancel", stopDragging);

  //   return () => {
  //     canvas.removeEventListener("wheel", handleWheel);
  //     canvas.removeEventListener("pointerdown", handlePointerDown);
  //     canvas.removeEventListener("pointermove", handlePointerMove);
  //     canvas.removeEventListener("pointerup", stopDragging);
  //     canvas.removeEventListener("pointercancel", stopDragging);
  //   };
  // }
}

/**
 * CLTLayerType
 * --------------------------------------------------------------------------
 * Represents a single lamella/plank layer inside a CLT panel, exactly as
 * illustrated in the README (Layer 1, Layer 2, ... each with its own
 * thickness and grain orientation).
 */
class CLTLayerType {
    /**
     * @param {Object} params
     * @param {number} params.layerNumber  1-based position counted from the
     *                                      top of the panel (Layer 1 = top).
     * @param {number} params.thickness    Layer thickness, in mm.
     * @param {number} params.angle        Grain orientation relative to the
     *                                      panel's major (XX) span direction.
     *                                      Only 0 or 90 (degrees) is valid.
     * @param {MaterialGrade} params.grade Material grade of this layer.
     */
    constructor({ layerNumber, thickness, angle, grade }) {
        this.layerNumber = layerNumber;
        this.thickness = thickness;
        this.angle = angle;
        this.grade = grade;

        this.#validate();
    }

    #validate() {
        if (!Number.isFinite(this.thickness) || this.thickness <= 0) {
            throw new Error(`Layer ${this.layerNumber}: thickness must be a positive number.`);
        }
        if (this.angle !== 0 && this.angle !== 90) {
            throw new Error(`Layer ${this.layerNumber}: angle must be 0 or 90 degrees.`);
        }
        if (!(this.grade instanceof MaterialGrade)) {
            throw new Error(`Layer ${this.layerNumber}: grade must be a MaterialGrade instance.`);
        }
    }

    /** @returns {boolean} true if the layer runs parallel to the major (XX) span direction */
    isLongitudinal() {
        return this.angle === 0;
    }

    /**
     * Effective Modulus of Elasticity of this layer in the major (XX)
     * bending direction.
     *
     * Per the Shear Analogy / Gamma Method simplification used in the
     * reference calculation (see Excel cell AD40 logic), a cross layer
     * (90deg) is assumed not to contribute bending stiffness in the XX
     * direction - it only contributes shear (rolling-shear) coupling
     * between the longitudinal layers. Hence E,XX = 0 for cross layers.
     *
     * @returns {number} MPa
     */
    getEffectiveModulusXX() {
        return this.isLongitudinal() ? this.grade.E : 0;
    }
}

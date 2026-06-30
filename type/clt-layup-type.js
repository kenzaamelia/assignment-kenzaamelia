/**
 * CLTLayupType
 * --------------------------------------------------------------------------
 * Represents the full CLT cross-section build-up: a collection of
 * CLTLayerType ordered from top (Layer 1) to bottom (Layer N), plus the
 * section properties (effective width / reference span) needed by the
 * Panel Properties calculation.
 */
class CLTLayupType {
    /**
     * @param {Object} [params]
     * @param {string} [params.name]     Label for this layup.
     * @param {number} [params.beff]     Effective width, mm (Excel D18, default 1000mm).
     * @param {number} [params.length]   Reference span Lref, mm. Used by the
     *                                    Gamma Method to compute the layer
     *                                    coupling factor (Excel H9, in meters
     *                                    in the sheet - stored here in mm).
     * @param {CLTLayerType[]} [params.layers]
     */
    constructor({ name = 'CLT Layup', beff = 1000, length = 5000, layers = [] } = {}) {
        this.name = name;
        this.beff = beff;
        this.length = length;
        this.layers = layers;
    }

    /** @param {CLTLayerType} layer */
    addLayer(layer) {
        this.layers.push(layer);
        return this;
    }

    /** @returns {CLTLayerType[]} */
    getLayers() {
        return this.layers;
    }

    /** @returns {number} */
    getLayerCount() {
        return this.layers.length;
    }

    /** @returns {number} total panel thickness, mm */
    getTotalThickness() {
        return this.layers.reduce((sum, layer) => sum + layer.thickness, 0);
    }

    /**
     * A CLT layup is "symmetric top-to-bottom" when, mirrored about its
     * mid-thickness, every layer matches its mirror counterpart in
     * thickness, grain angle, and material grade. This is a real physical
     * requirement for CLT panels (it avoids warping from unbalanced
     * stiffness/shrinkage) and is required by the Shear Analogy method
     * implemented in this calculator.
     *
     * @returns {boolean}
     */
    isSymmetric() {
        const layers = this.layers;
        const n = layers.length;
        for (let i = 0; i < Math.floor(n / 2); i++) {
            const top = layers[i];
            const bottom = layers[n - 1 - i];
            if (
                top.thickness !== bottom.thickness ||
                top.angle !== bottom.angle ||
                top.grade.name !== bottom.grade.name
            ) {
                return false;
            }
        }
        return true;
    }

    /**
     * Validates this layup against the rules required by the Shear Analogy
     * Method:
     *  - 3 to 9 layers
     *  - symmetric top-to-bottom
     * Throws an Error with a human readable message if invalid.
     */
    validateForShearAnalogy() {
        const n = this.getLayerCount();
        if (n < 3 || n > 9) {
            throw new Error('Shear Analogy method only supports panels with 3-9 layers.');
        }
        if (!this.isSymmetric()) {
            throw new Error('Shear Analogy method requires a layup that is symmetric top-to-bottom.');
        }
    }

    /**
     * Validates this layup against the rules required by the Gamma Method:
     *  - exactly 3 or 5 layers (the simplified mechanically-jointed-beam
     *    analogy used here is only valid for these configurations - see
     *    GammaMethod for details).
     * Throws an Error with a human readable message if invalid.
     */
    validateForGamma() {
        const n = this.getLayerCount();
        if (n !== 3 && n !== 5) {
            throw new Error('Gamma method only supports panels with exactly 3 or 5 layers.');
        }
    }

    /**
     * Builds a CLTLayupType with a standard, symmetric, alternating
     * (0/90/0/90/.../0) lamination pattern - the typical real-world CLT
     * product configuration illustrated in the README - using a single
     * grade and a single thickness for every layer.
     *
     * @param {Object} params
     * @param {number} params.layerCount
     * @param {number} params.thickness   thickness applied to every layer, mm
     * @param {MaterialGrade} params.grade
     * @param {number} [params.beff]
     * @param {number} [params.length]
     * @returns {CLTLayupType}
     */
    static buildAlternatingSymmetric({ layerCount, thickness, grade, beff = 1000, length = 5000 }) {
        const angles = CLTLayupType.#generateSymmetricAngles(layerCount);
        const layup = new CLTLayupType({ beff, length });
        angles.forEach((angle, index) => {
            layup.addLayer(new CLTLayerType({
                layerNumber: index + 1,
                thickness,
                angle,
                grade,
            }));
        });
        return layup;
    }

    /**
     * Generates a top-to-bottom symmetric, alternating 0/90 angle sequence
     * for a given layer count, mirrored about the panel mid-thickness.
     * e.g. n=3 -> [0,90,0], n=5 -> [0,90,0,90,0], n=4 -> [0,90,90,0]
     * @param {number} n
     * @returns {number[]}
     */
    static #generateSymmetricAngles(n) {
        const half = Math.ceil(n / 2);
        const firstHalf = Array.from({ length: half }, (_, i) => (i % 2 === 0 ? 0 : 90));
        const secondHalf = [...firstHalf].reverse().slice(n % 2 === 0 ? 0 : 1);
        return [...firstHalf, ...secondHalf];
    }
}

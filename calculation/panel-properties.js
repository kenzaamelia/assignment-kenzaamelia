/**
 * Panel Properties Calculation
 * ==========================================================================
 * Implements the two analytical methods commonly used to derive the
 * effective bending stiffness (EIeff) of a CLT (Cross Laminated Timber)
 * panel, following the "Mechanically Jointed Beam" family of methods
 * described in proHolz Massivholz Vol.1:
 *
 *   - Shear Analogy Method   (Section 4.1.3) - valid for 3 to 9 layers,
 *                              requires a layup symmetric top-to-bottom.
 *   - Gamma Method            (Section 4.2)   - valid for exactly 3 or 5
 *                              layers only (the simplified, single
 *                              coupling-factor analogy used here loses
 *                              accuracy beyond 5 layers, which is exactly
 *                              why real-world tools restrict it).
 *
 * How to use:
 *   const result = new ShearAnalogyMethod().calculate(cltLayup);
 *   const result = new GammaMethod().calculate(cltLayup);
 *   // result instanceof PanelPropertiesType
 *
 * Shared geometry (centroid position, neutral axis, own moment of inertia)
 * is computed once in the abstract base class. The two subclasses only
 * differ in how much each layer's Steiner term ("EI * A * a^2") is allowed
 * to contribute, expressed through a per-layer coupling factor (gamma):
 *   - Shear Analogy treats the bond between layers as fully rigid: gamma = 1
 *     for every layer.
 *   - Gamma Method treats the bond as semi-rigid: gamma < 1 for layers
 *     connected through a shear-flexible (rolling shear) cross layer.
 */

/**
 * Abstract base class. Do not instantiate directly.
 */
class PanelProperties {
    /**
     * @param {CLTLayupType} cltLayup
     * @returns {PanelPropertiesType}
     */
    calculate(cltLayup) {
        throw new Error('calculate() must be implemented by a subclass of PanelProperties.');
    }

    /**
     * @returns {string} human readable method name, used by subclasses.
     */
    getMethodName() {
        throw new Error('getMethodName() must be implemented by a subclass of PanelProperties.');
    }

    /**
     * Computes shared per-layer geometry that both methods need:
     *  - yi  : centroid distance from the panel top, mm
     *  - E   : effective E,XX of the layer (0 for cross layers)
     *  - A   : area per unit width, beff * ti
     *  - Ii  : own moment of inertia, beff * ti^3 / 12
     * and the overall (E*A weighted) neutral axis position.
     *
     * @protected
     * @param {CLTLayupType} cltLayup
     * @returns {{beff:number, positions:{yi:number,E:number,A:number,Ii:number}[], neutralAxis:number}}
     */
    _computeGeometry(cltLayup) {
        const beff = cltLayup.beff;
        const layers = cltLayup.getLayers();

        let cumulative = 0;
        const positions = layers.map((layer) => {
            const yi = cumulative + layer.thickness / 2;
            cumulative += layer.thickness;

            const E = layer.getEffectiveModulusXX();
            const A = beff * layer.thickness;
            const Ii = (beff * Math.pow(layer.thickness, 3)) / 12;

            return { yi, E, A, Ii };
        });

        const weightedSum = positions.reduce((sum, p) => sum + p.E * p.A * p.yi, 0);
        const weightTotal = positions.reduce((sum, p) => sum + p.E * p.A, 0);
        // Falls back to mid-thickness if every layer happens to have E=0
        // (shouldn't occur for a valid layup, but avoids a divide-by-zero).
        const neutralAxis = weightTotal > 0 ? weightedSum / weightTotal : cltLayup.getTotalThickness() / 2;

        return { beff, positions, neutralAxis };
    }

    /**
     * Per-layer coupling factor (gamma). Subclasses override this to
     * express how "rigid" the bond is between a given layer and the rest
     * of the panel.
     *
     * @protected
     * @param {CLTLayerType} layer
     * @param {number} index           0-based index within cltLayup.getLayers()
     * @param {CLTLayerType[]} layers
     * @param {CLTLayupType} cltLayup
     * @returns {number} gamma, between 0 and 1
     */
    _getCouplingFactor(layer, index, layers, cltLayup) {
        return 1;
    }

    /**
     * Shared assembly: combines geometry + coupling factor into the final
     * PanelPropertiesType result.
     *
     * @protected
     * @param {CLTLayupType} cltLayup
     * @returns {PanelPropertiesType}
     */
    _assemble(cltLayup) {
        const { beff, positions, neutralAxis } = this._computeGeometry(cltLayup);
        const layers = cltLayup.getLayers();

        let EIeff = 0;
        const layerResults = layers.map((layer, index) => {
            const { yi, E, A, Ii } = positions[index];
            const ai = Math.abs(yi - neutralAxis);
            const gamma = this._getCouplingFactor(layer, index, layers, cltLayup);

            const EIi_own = E * Ii;
            const EIi_offset = gamma * E * A * ai * ai;
            const EIi_total = EIi_own + EIi_offset;

            EIeff += EIi_total;

            return new CLTLayerPropertiesType({
                layerNumber: layer.layerNumber,
                thickness: layer.thickness,
                angle: layer.angle,
                grade: layer.grade.name,
                E, A, yi, ai, Ii, gamma,
                EIi_own, EIi_offset, EIi_total,
            });
        });

        return new PanelPropertiesType({
            method: this.getMethodName(),
            beff,
            totalThickness: cltLayup.getTotalThickness(),
            neutralAxis,
            EIeff,
            layers: layerResults,
        });
    }
}

/**
 * Shear Analogy Method
 * --------------------------------------------------------------------------
 * Treats the connection between every layer as fully rigid (gamma = 1 for
 * all layers), i.e. EIeff = sum( Ei * Ii,own + Ei * Ai * ai^2 ).
 * Valid for 3-9 layers, and only for a layup symmetric top-to-bottom (this
 * is required so the neutral axis sits exactly at mid-thickness and the
 * "two parallel beams + rigid shear connection" analogy holds).
 */
class ShearAnalogyMethod extends PanelProperties {
    getMethodName() {
        return 'Shear Analogy';
    }

    /**
     * @param {CLTLayupType} cltLayup
     * @returns {PanelPropertiesType}
     */
    calculate(cltLayup) {
        cltLayup.validateForShearAnalogy();
        return this._assemble(cltLayup);
    }

    // Shear Analogy assumes a fully rigid bond -> gamma is always 1.
    // (inherits the base class default, kept explicit here for clarity)
    _getCouplingFactor() {
        return 1;
    }
}

/**
 * Gamma Method
 * --------------------------------------------------------------------------
 * Treats the bond between a longitudinal (0deg) layer and the panel's
 * reference axis as semi-rigid, governed by the rolling-shear stiffness of
 * the cross (90deg) layer directly bonded to it:
 *
 *   gamma_i = 1 / ( 1 + (pi^2 * Ei * ti * tc) / (GR,c * Lref^2) )
 *
 * where:
 *   Ei   = effective E,XX of layer i
 *   ti   = thickness of layer i
 *   tc   = thickness of the adjacent cross layer bonded to layer i
 *   GR,c = rolling shear modulus of that adjacent cross layer
 *   Lref = reference span used to evaluate the connection's flexibility
 *
 * The single, centrally-located layer (the panel's geometric/material
 * symmetry axis) is the calculation's reference and always uses gamma = 1
 * (its Steiner term, ai, is zero anyway for a symmetric layup).
 *
 * This simplified single-coupling-factor analogy is only accurate for 3 or
 * 5 layer panels - beyond that, the load path between outer layers and the
 * reference layer is no longer a single bonded interface, which is why
 * real-world CLT design guides (and this calculator) restrict the Gamma
 * Method to 3 or 5 layers and recommend Shear Analogy for 6+ layers.
 */
class GammaMethod extends PanelProperties {
    getMethodName() {
        return 'Gamma';
    }

    /**
     * @param {CLTLayupType} cltLayup
     * @returns {PanelPropertiesType}
     */
    calculate(cltLayup) {
        cltLayup.validateForGamma();
        return this._assemble(cltLayup);
    }

    /**
     * @protected
     * @override
     */
    _getCouplingFactor(layer, index, layers, cltLayup) {
        const n = layers.length;
        const centerIndex = (n - 1) / 2; // valid integer for n = 3 or 5

        // Reference (central) layer: treated as rigid (gamma = 1).
        if (index === centerIndex) {
            return 1;
        }

        // Cross layers don't carry EI,XX themselves (E = 0), so their
        // gamma value never affects EIeff - default to 1 for clarity.
        if (!layer.isLongitudinal()) {
            return 1;
        }

        // Longitudinal layer: find the cross layer directly bonded to it
        // (the immediate neighbour towards the panel center).
        const neighbourIndex = index < centerIndex ? index + 1 : index - 1;
        const connectingLayer = layers[neighbourIndex];

        const E = layer.getEffectiveModulusXX();
        const t = layer.thickness;
        const tc = connectingLayer.thickness;
        const GR = connectingLayer.grade.G90;
        const L = cltLayup.length;

        const flexibility = (Math.pow(Math.PI, 2) * E * t * tc) / (GR * L * L);
        return 1 / (1 + flexibility);
    }
}

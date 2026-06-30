/**
 * CLTLayerPropertiesType
 * --------------------------------------------------------------------------
 * Holds the *calculated* (output) properties of a single layer, produced by
 * PanelProperties.calculate(). This is intentionally a separate class from
 * CLTLayerType (the input data) so that input data and calculation results
 * stay decoupled - CLTLayerType never mutates once defined by the user.
 */
class CLTLayerPropertiesType {
    /**
     * @param {Object} params
     * @param {number} params.layerNumber
     * @param {number} params.thickness     ti, mm
     * @param {number} params.angle         degrees (0 or 90)
     * @param {string} params.grade         grade name, e.g. "MGP10"
     * @param {number} params.E             Effective E,XX used for this layer, MPa
     * @param {number} params.A             Cross-section area per unit width, mm^2/m (beff * ti)
     * @param {number} params.yi            Centroid distance from panel top, mm
     * @param {number} params.ai            Centroid distance from neutral axis, mm
     * @param {number} params.Ii            Own moment of inertia, beff*ti^3/12, mm^4
     * @param {number} params.gamma         Coupling factor (1.0 for Shear Analogy / rigid connection)
     * @param {number} params.EIi_own       E * Ii, own bending stiffness contribution
     * @param {number} params.EIi_offset    gamma * E * A * ai^2, Steiner term contribution
     * @param {number} params.EIi_total     EIi_own + EIi_offset
     */
    constructor({
        layerNumber, thickness, angle, grade,
        E, A, yi, ai, Ii, gamma,
        EIi_own, EIi_offset, EIi_total,
    }) {
        this.layerNumber = layerNumber;
        this.thickness = thickness;
        this.angle = angle;
        this.grade = grade;
        this.E = E;
        this.A = A;
        this.yi = yi;
        this.ai = ai;
        this.Ii = Ii;
        this.gamma = gamma;
        this.EIi_own = EIi_own;
        this.EIi_offset = EIi_offset;
        this.EIi_total = EIi_total;
    }
}

/**
 * PanelPropertiesType
 * --------------------------------------------------------------------------
 * The aggregate result returned by PanelProperties.calculate(CLTLayupType).
 * Contains the overall section properties plus the per-layer breakdown
 * (CLTLayerPropertiesType[]) used to render the front-view output table.
 */
class PanelPropertiesType {
    /**
     * @param {Object} [params]
     * @param {string} [params.method]          'Shear Analogy' | 'Gamma'
     * @param {number} [params.beff]            mm
     * @param {number} [params.totalThickness]  mm
     * @param {number} [params.neutralAxis]     distance from panel top, mm
     * @param {number} [params.EIeff]           Effective bending stiffness, N-mm^2/m
     * @param {CLTLayerPropertiesType[]} [params.layers]
     */
    constructor({
        method = '',
        beff = 0,
        totalThickness = 0,
        neutralAxis = 0,
        EIeff = 0,
        layers = [],
    } = {}) {
        this.method = method;
        this.beff = beff;
        this.totalThickness = totalThickness;
        this.neutralAxis = neutralAxis;
        this.EIeff = EIeff;
        this.layers = layers;
    }
}

/**
 * Calculator Controller
 * ==========================================================================
 * Wires the Input Section to the calculation engine (PanelProperties) and
 * renders the Output Section.
 *
 * Flow:
 *   1. Read form inputs -> build a CLTLayupType (data structure).
 *   2. Pick the right PanelProperties strategy (ShearAnalogyMethod /
 *      GammaMethod) based on the selected Analytical Method.
 *   3. PanelProperties.calculate(CLTLayupType) -> PanelPropertiesType.
 *   4. Render PanelPropertiesType to the front view.
 *
 * Only the Input Section and the Output Render are shown, as required:
 * when "Shear Analogy" is selected, the Gamma output is hidden and vice
 * versa.
 */

(function () {
    'use strict';

    const els = {
        form: () => document.getElementById('calculator-form'),
        method: () => document.getElementById('input-method'),
        grade: () => document.getElementById('input-grade'),
        layerCount: () => document.getElementById('input-layer-count'),
        thickness: () => document.getElementById('input-thickness'),
        beff: () => document.getElementById('input-beff'),
        length: () => document.getElementById('input-length'),
        layerCountHelp: () => document.getElementById('layer-count-help'),
        alertBox: () => document.getElementById('output-alert'),
        layupPreview: () => document.getElementById('layup-preview'),
        shearAnalogyOutput: () => document.getElementById('shear-analogy-output'),
        gammaOutput: () => document.getElementById('gamma-output'),
    };

    const LAYER_COUNT_RULES = {
        'shear-analogy': { min: 3, max: 9, allowed: null },
        'gamma': { min: 3, max: 5, allowed: [3, 5] },
    };

    function init() {
        renderLayerCountOptions();
        els.method().addEventListener('change', () => {
            renderLayerCountOptions();
            calculateAndRender();
        });
        els.form().addEventListener('input', calculateAndRender);
        els.form().addEventListener('submit', (e) => {
            e.preventDefault();
            calculateAndRender();
        });

        calculateAndRender();
    }

    /** Rebuilds the "Total Layers" <select> options based on the chosen method. */
    function renderLayerCountOptions() {
        const method = els.method().value;
        const rule = LAYER_COUNT_RULES[method];
        const select = els.layerCount();
        const previousValue = Number(select.value) || rule.min;

        const options = rule.allowed
            ? rule.allowed
            : Array.from({ length: rule.max - rule.min + 1 }, (_, i) => rule.min + i);

        select.innerHTML = options.map((n) => `<option value="${n}">${n}</option>`).join('');

        const closest = options.includes(previousValue)
            ? previousValue
            : options.reduce((a, b) => (Math.abs(b - previousValue) < Math.abs(a - previousValue) ? b : a));
        select.value = closest;

        els.layerCountHelp().textContent = method === 'shear-analogy'
            ? 'Shear Analogy supports 3-9 layers (must be symmetric top-to-bottom).'
            : 'Gamma Method only supports 3 or 5 layers.';
    }

    /** Reads the Input Section and returns a CLTLayupType, or throws on bad input. */
    function readLayupFromForm() {
        const grade = MaterialGradeRegistry.get(els.grade().value);
        const layerCount = Number(els.layerCount().value);
        const thickness = Number(els.thickness().value);
        const beff = Number(els.beff().value);
        const lengthMm = Number(els.length().value) * 1000; // input is in meters

        if (!Number.isFinite(thickness) || thickness <= 0) {
            throw new Error('Thickness per layer must be a positive number.');
        }
        if (!Number.isFinite(beff) || beff <= 0) {
            throw new Error('Effective width (beff) must be a positive number.');
        }
        if (!Number.isFinite(lengthMm) || lengthMm <= 0) {
            throw new Error('Span / reference length must be a positive number.');
        }

        return CLTLayupType.buildAlternatingSymmetric({
            layerCount,
            thickness,
            grade,
            beff,
            length: lengthMm,
        });
    }

    function getMethodInstance(method) {
        return method === 'shear-analogy' ? new ShearAnalogyMethod() : new GammaMethod();
    }

    function calculateAndRender() {
        const method = els.method().value;
        clearAlert();

        let cltLayup;
        try {
            cltLayup = readLayupFromForm();
        } catch (err) {
            showAlert(err.message);
            hideOutputs();
            return;
        }

        renderLayupPreview(cltLayup);

        let result;
        try {
            result = getMethodInstance(method).calculate(cltLayup);
        } catch (err) {
            showAlert(err.message);
            hideOutputs();
            return;
        }

        renderOutput(method, result);
    }

    function showAlert(message) {
        const box = els.alertBox();
        box.textContent = message;
        box.classList.remove('d-none');
    }

    function clearAlert() {
        const box = els.alertBox();
        box.textContent = '';
        box.classList.add('d-none');
    }

    function hideOutputs() {
        els.shearAnalogyOutput().classList.add('d-none');
        els.gammaOutput().classList.add('d-none');
    }

    /** Renders a simple top-to-bottom visual of the CLT layup (mirrors the README illustration). */
    function renderLayupPreview(cltLayup) {
        const rows = cltLayup.getLayers().map((layer) => {
            const arrow = layer.angle === 0 ? '&rarr;' : '&uarr;';
            return `
                <div class="d-flex align-items-center justify-content-between border rounded px-3 py-2 mb-1 layup-row">
                    <span><strong>Layer ${layer.layerNumber}</strong> &nbsp; ${layer.angle}&deg; ${arrow}</span>
                    <span>${layer.thickness} mm &middot; ${layer.grade.name}</span>
                </div>`;
        }).join('');

        els.layupPreview().innerHTML = `
            <h5 class="mt-4">CLT Layup</h5>
            <div class="mb-2 text-muted">Total thickness: ${cltLayup.getTotalThickness()} mm</div>
            ${rows}
        `;
    }

    function renderOutput(method, result) {
        const layerRowsHtml = result.layers.map((l) => `
            <tr>
                <td>Layer ${l.layerNumber}</td>
                <td>${l.angle}&deg;</td>
                <td>${l.grade}</td>
                <td>${l.thickness.toFixed(1)}</td>
                <td>${l.E.toFixed(1)}</td>
                <td>${l.yi.toFixed(1)}</td>
                <td>${l.ai.toFixed(1)}</td>
                <td>${formatNumber(l.Ii)}</td>
                ${method === 'gamma' ? `<td>${l.gamma.toFixed(4)}</td>` : ''}
                <td>${formatNumber(l.EIi_total)}</td>
            </tr>
        `).join('');

        const tableHeadExtra = method === 'gamma' ? '<th>&gamma;<sub>i</sub></th>' : '';

        const html = `
            <div class="card mt-3">
                <div class="card-header fw-bold">${result.method} Method - Result</div>
                <div class="card-body">
                    <div class="row mb-3">
                        <div class="col-sm-4"><strong>Effective Width (beff):</strong> ${result.beff} mm</div>
                        <div class="col-sm-4"><strong>Total Thickness:</strong> ${result.totalThickness} mm</div>
                        <div class="col-sm-4"><strong>Neutral Axis:</strong> ${result.neutralAxis.toFixed(2)} mm</div>
                    </div>
                    <div class="table-responsive">
                        <table class="table table-sm table-bordered align-middle">
                            <thead class="table-light">
                                <tr>
                                    <th>Layer</th>
                                    <th>Angle</th>
                                    <th>Grade</th>
                                    <th>t<sub>i</sub> (mm)</th>
                                    <th>E<sub>i,XX</sub> (MPa)</th>
                                    <th>y<sub>i</sub> (mm)</th>
                                    <th>a<sub>i</sub> (mm)</th>
                                    <th>I<sub>i</sub> (mm&sup4;)</th>
                                    ${tableHeadExtra}
                                    <th>EI<sub>i</sub> (N-mm&sup2;)</th>
                                </tr>
                            </thead>
                            <tbody>${layerRowsHtml}</tbody>
                        </table>
                    </div>
                    <div class="alert alert-success mb-0">
                        <strong>EI<sub>eff</sub> (Bending Stiffness) = ${formatNumber(result.EIeff)} N-mm&sup2;/m</strong>
                    </div>
                </div>
            </div>
        `;

        if (method === 'shear-analogy') {
            els.shearAnalogyOutput().innerHTML = html;
            els.shearAnalogyOutput().classList.remove('d-none');
            els.gammaOutput().classList.add('d-none');
            els.gammaOutput().innerHTML = '';
        } else {
            els.gammaOutput().innerHTML = html;
            els.gammaOutput().classList.remove('d-none');
            els.shearAnalogyOutput().classList.add('d-none');
            els.shearAnalogyOutput().innerHTML = '';
        }
    }

    function formatNumber(value) {
        return Number(value).toLocaleString('en-US', { maximumFractionDigits: 0 });
    }

    document.addEventListener('DOMContentLoaded', init);
})();

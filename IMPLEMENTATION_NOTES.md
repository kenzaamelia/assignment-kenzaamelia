# Implementation Notes

## Data Structure (OOP)

| Class | Role |
|---|---|
| `MaterialGrade` / `MaterialGradeRegistry` | Input data: timber grade properties (E, E90, G, G90), per `floor-panel-properties.xlsx` cells P8:T9. |
| `CLTLayerType` | Input data: a single lamella (thickness, angle 0/90, grade). |
| `CLTLayupType` | Input data: ordered collection of `CLTLayerType` (top -> bottom) + `beff`/`length`. Owns validation rules (`validateForShearAnalogy`, `validateForGamma`, `isSymmetric`) and a factory (`buildAlternatingSymmetric`) that generates a standard symmetric 0/90 layup. |
| `PanelProperties` (abstract) | Calculation engine. Shared geometry (`_computeGeometry`) + per-layer coupling factor (`_getCouplingFactor`, overridden by subclasses) + assembly (`_assemble`). |
| `ShearAnalogyMethod extends PanelProperties` | Coupling factor (gamma) = 1 for every layer (rigid bond). |
| `GammaMethod extends PanelProperties` | Coupling factor computed per layer via the Gamma-Method formula (semi-rigid bond through the adjacent cross layer). |
| `CLTLayerPropertiesType` | Output data: calculated values for one layer. |
| `PanelPropertiesType` | Output data: aggregate result (`EIeff`, neutral axis, etc.) + `CLTLayerPropertiesType[]`. |

`PanelProperties.calculate(CLTLayupType) -> PanelPropertiesType`, as requested.

## Formulas used

Both methods compute the effective bending stiffness as:

```
EIeff = sum( Ei * Ii_own  +  gamma_i * Ei * Ai * ai^2 )
```

- `Ei` = E,XX of the layer. **Cross (90deg) layers contribute Ei = 0** (they don't carry bending stiffness in the panel's major direction, only the longitudinal layers do) - this follows the same simplification used in the reference Excel (cell `AD40`).
- `Ai = beff * ti`, `Ii_own = beff * ti^3 / 12`.
- `ai` = distance from the layer's centroid to the panel's neutral axis (E*A-weighted; reduces to mid-thickness for a symmetric layup).
- `gamma_i` (coupling factor):
  - **Shear Analogy**: `gamma_i = 1` for every layer (fully rigid bond). Reference: proHolz Massivholz Vol.1, Section 4.1.3.
  - **Gamma Method**: `gamma_i = 1` for the central/reference layer; for every other longitudinal layer:

    ```
    gamma_i = 1 / ( 1 + (pi^2 * Ei * ti * tc) / (GR,c * Lref^2) )
    ```

    where `tc` and `GR,c` are the thickness and rolling-shear modulus of the cross layer directly bonded to layer `i`. Reference: proHolz Massivholz Vol.1, Section 4.2 (Mechanically Jointed Beams Theory / EN 1995-1-1 Annex B, adapted for a continuous glued connection).

## Why the layer-count limits exist

- **Shear Analogy (3-9 layers)**: works for any number of layers because it always treats the bond as rigid - no extra assumption about which layer is "the reference" is needed.
- **Gamma Method (3 or 5 layers only)**: the simplified single-coupling-factor approach assumes every outer longitudinal layer is bonded to the reference (central) layer through exactly **one** adjacent cross layer. That assumption only holds for 3 or 5 layers; for 7+ layers the load path between outer and reference layers passes through more than one interface, and the method becomes inaccurate - which is exactly why this calculator (and real CLT design guides) restrict Gamma to 3/5 layers and recommend Shear Analogy beyond that.

## Symmetry requirement

A CLT layup is required to be symmetric top-to-bottom for the Shear Analogy method (enforced in `CLTLayupType.isSymmetric()` / `validateForShearAnalogy()`). This also reflects real CLT manufacturing practice (an unbalanced layup warps from differential shrinkage/stiffness).

## Note on the source spreadsheet

`floor-panel-properties.xlsx` references an external workbook (`'[1]Units Converter'`, `'[2]Units Converter'`) that was not included in the export, so several cells (`$CH53`, `$CH$89`, `$CJ25`, `$CK33`) are unresolved in the file as provided. The formulas above were re-derived from the resolvable parts of the sheet (cells `AA40:AF59` for Shear Analogy and `AA69:AM81` for Gamma) and cross-checked against the published Shear Analogy / Gamma Method literature (proHolz Massivholz Vol.1) referenced directly in the sheet (cells `K39`, `K68`).

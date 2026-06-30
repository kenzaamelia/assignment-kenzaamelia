/**
 * MaterialGrade
 * --------------------------------------------------------------------------
 * Represents a timber strength grade (e.g. MGP10, MGP12) and its mechanical
 * properties used for CLT panel stiffness calculation.
 *
 * Values are taken from the reference Excel ("Panel Properties" sheet,
 * cells P8:T9):
 *
 *   Grade   | E (MPa) | E_90 (MPa) | G (MPa) | G_90 (MPa)
 *   MGP10   | 1100    | 110        | 687.5   | 62.5
 *   MGP12   | 1100    | 110        | 687.5   | 62.5
 *
 * - E      : Modulus of Elasticity parallel to grain (longitudinal / 0deg)
 * - E_90   : Modulus of Elasticity perpendicular to grain (90deg)
 * - G      : Shear modulus (in-plane, longitudinal)
 * - G_90   : Rolling shear modulus (cross-layer / perpendicular plane),
 *            this is the governing stiffness for the bond between layers
 *            used by the Gamma Method.
 */
class MaterialGrade {
    /**
     * @param {string} name
     * @param {number} E     Modulus of Elasticity parallel to grain (MPa)
     * @param {number} E90   Modulus of Elasticity perpendicular to grain (MPa)
     * @param {number} G     Shear modulus (MPa)
     * @param {number} G90   Rolling shear modulus (MPa)
     */
    constructor(name, E, E90, G, G90) {
        this.name = name;
        this.E = E;
        this.E90 = E90;
        this.G = G;
        this.G90 = G90;
    }
}

/**
 * Registry / factory for known material grades.
 * Keeps a single source of truth so UI <select> options and calculation
 * classes always read from the same data.
 */
class MaterialGradeRegistry {
    static #grades = new Map([
        ['MGP10', new MaterialGrade('MGP10', 1100, 110, 687.5, 62.5)],
        ['MGP12', new MaterialGrade('MGP12', 1100, 110, 687.5, 62.5)],
    ]);

    /**
     * @param {string} name
     * @returns {MaterialGrade}
     */
    static get(name) {
        const grade = MaterialGradeRegistry.#grades.get(name);
        if (!grade) {
            throw new Error(`Unknown material grade: "${name}"`);
        }
        return grade;
    }

    /**
     * @returns {string[]} list of available grade names
     */
    static list() {
        return Array.from(MaterialGradeRegistry.#grades.keys());
    }

    /**
     * Register a new / custom grade at runtime (useful if the calculator
     * needs to support more species/grades later on without touching the
     * calculation classes).
     * @param {MaterialGrade} grade
     */
    static register(grade) {
        MaterialGradeRegistry.#grades.set(grade.name, grade);
    }
}

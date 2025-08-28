# energy_calc.py

import numpy as np
from qiskit_nature.second_q.drivers import PySCFDriver
from qiskit_nature.units import DistanceUnit
from qiskit_nature.second_q.mappers import JordanWignerMapper
from qiskit.circuit.library import TwoLocal
from qiskit.quantum_info import Statevector
from scipy.optimize import minimize
import gc

def build_problem_from_geometry(geometry: str):
    driver = PySCFDriver(atom=geometry, unit=DistanceUnit.ANGSTROM, basis="sto3g")
    problem = driver.run()
    nuc_rep = problem.nuclear_repulsion_energy
    del driver
    gc.collect()
    return problem, nuc_rep

def compute_both_energies(geometry: str, vqe_reps: int = 1, vqe_maxiter: int = 2000):
    problem, nuc_rep = build_problem_from_geometry(geometry)
    mapper = JordanWignerMapper()
    second_q_ops = problem.second_q_ops()
    main_op = second_q_ops[0]
    qubit_op = mapper.map(main_op)
    H_mat = np.array(qubit_op.to_matrix(), dtype=complex)
    n_qubits = int(np.log2(H_mat.shape[0]))

    # Classical energy
    evals, _ = np.linalg.eigh(H_mat)
    classical_energy = float(np.min(evals) + nuc_rep)

    # VQE using TwoLocal
    ansatz = TwoLocal(n_qubits, "ry", "cz", reps=vqe_reps)
    n_params = ansatz.num_parameters

    def energy_from_params(params):
        params = np.asarray(params, dtype=float).ravel()
        circ = ansatz.assign_parameters(params)
        sv = Statevector.from_instruction(circ)
        vec = sv.data
        return float(np.real(np.vdot(vec, H_mat @ vec)) + nuc_rep)

    import numpy as np
    rng = np.random.default_rng(42)
    init = 0.05 * rng.standard_normal(n_params) if n_params > 0 else np.array([])

    if n_params == 0:
        vqe_energy = energy_from_params(init)
    else:
        res = minimize(energy_from_params, x0=init, method="COBYLA",
                       options={"maxiter": int(vqe_maxiter), "tol": 1e-6})
        vqe_energy = float(res.fun)

    del mapper, second_q_ops, main_op, qubit_op, H_mat, ansatz
    gc.collect()

    return {"classical": classical_energy, "vqe": vqe_energy}

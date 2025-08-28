//New Clg mail chatgpt


import React, { useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Text } from "@react-three/drei";
import * as THREE from "three";

/* ===========================
   Visual Settings / Palettes
   =========================== */
const ATOM_COLOR = {
  H: 0xe8eaed,
  C: 0x6bff6b,
  N: 0x5b6dff,
  O: 0xff5e57,
  F: 0x00f5ff,
  Li: 0xff77b0,
};
const ATOM_RADIUS = { H: 0.38, C: 0.52, N: 0.55, O: 0.55, F: 0.55, Li: 0.62 };
const BOND_COLOR = 0xffef9e;
const SEARCHABLE = ["H", "C", "N", "O", "F", "Li"];

const PREF_VECTORS = {
  C: [
    new THREE.Vector3(1, 1, 1),
    new THREE.Vector3(-1, -1, 1),
    new THREE.Vector3(-1, 1, -1),
    new THREE.Vector3(1, -1, -1),
  ],
  N: [
    new THREE.Vector3(1, 0.2, 0.9).normalize(),
    new THREE.Vector3(-0.9, 0.2, 0.4).normalize(),
    new THREE.Vector3(-0.1, 0.9, -0.8).normalize(),
  ],
  O: [
    new THREE.Vector3(1, 0.2, 0.2).normalize(),
    new THREE.Vector3(-0.8, 0.6, -0.2).normalize(),
  ],
};

const R_BOND = 2.0; // bond length
const API_BASE = "https://quantum-electron-energy-sim.onrender.com/";

/* Helpers */
const evenSpreadX = (count, idx, spacing = 12) =>
  -((count - 1) * spacing) / 2 + idx * spacing;
const unit = (v) => (v.length() === 0 ? v : v.clone().normalize());

function nextDirection(el, usedCount) {
  const pref = PREF_VECTORS[el];
  if (pref && usedCount < pref.length) return pref[usedCount].clone();
  const angle = (usedCount * 2 * Math.PI) / 6;
  const v = new THREE.Vector3(
    Math.cos(angle),
    Math.sin(angle),
    Math.sin(angle * 1.5) * 0.4
  );
  return unit(v);
}

/* ✅ Bond Angle Calculation */
function calculateAngle(atomA, atomB, atomC) {
  const BA = {
    x: atomA.x - atomB.x,
    y: atomA.y - atomB.y,
    z: atomA.z - atomB.z || 0,
  };
  const BC = {
    x: atomC.x - atomB.x,
    y: atomC.y - atomB.y,
    z: atomC.z - atomB.z || 0,
  };

  const dotProduct = BA.x * BC.x + BA.y * BC.y + BA.z * BC.z;
  const magnitudeBA = Math.sqrt(BA.x ** 2 + BA.y ** 2 + BA.z ** 2);
  const magnitudeBC = Math.sqrt(BC.x ** 2 + BC.y ** 2 + BC.z ** 2);

  const angleRad = Math.acos(dotProduct / (magnitudeBA * magnitudeBC));
  return (angleRad * 180) / Math.PI; // degrees
}

/* ============ Scene Primitives ============ */
function Atom({ atom, selected, onClick, shiftedPos }) {
  const r = ATOM_RADIUS[atom.el] ?? 0.45;
  return (
    <group>
      <mesh
        position={shiftedPos}
        onClick={() => onClick(atom.id)}
        castShadow
        receiveShadow
        scale={selected ? 1.09 : 1}
      >
        <sphereGeometry args={[r, 48, 48]} />
        <meshPhysicalMaterial
          color={ATOM_COLOR[atom.el] ?? 0xcccccc}
          emissive={ATOM_COLOR[atom.el] ?? 0x666666}
          emissiveIntensity={0.18}
          roughness={0.25}
          metalness={0.1}
          clearcoat={1}
          clearcoatRoughness={0.15}
        />
      </mesh>

      {selected && (
        <mesh
          position={[shiftedPos[0], shiftedPos[1], shiftedPos[2] - 0.02]}
        >
          <ringGeometry args={[r * 1.22, r * 1.38, 64]} />
          <meshBasicMaterial color={0x9efcff} />
        </mesh>
      )}

      <Text
        position={[shiftedPos[0], shiftedPos[1] + r + 0.55, shiftedPos[2]]}
        fontSize={0.42}
        color="#ffffff"
        outlineWidth={0.02}
        outlineColor="#000000"
      >
        {atom.el}
      </Text>
    </group>
  );
}

/* Growing bond animation */
function GrowingBond({ from, to, onDone }) {
  const cylRef = useRef();
  const pulseRef = useRef();
  const dir = useMemo(
    () => new THREE.Vector3(...to).sub(new THREE.Vector3(...from)),
    [from, to]
  );
  const L = dir.length();
  const u = unit(dir);
  const quat = useMemo(() => {
    const y = new THREE.Vector3(0, 1, 0);
    const q = new THREE.Quaternion();
    q.setFromUnitVectors(y, u);
    return q;
  }, [u]);

  const t = useRef(0);
  useFrame((_, delta) => {
    if (!cylRef.current || !pulseRef.current) return;
    t.current = Math.min(1, t.current + delta * 1.6);
    const lenNow = L * t.current;

    cylRef.current.scale.set(1, lenNow, 1);
    const half = u.clone().multiplyScalar(lenNow / 2);
    const pos = new THREE.Vector3(...from).add(half);
    cylRef.current.position.set(pos.x, pos.y, pos.z);
    cylRef.current.setRotationFromQuaternion(quat);

    const pulsePos = new THREE.Vector3(...from).add(
      u.clone().multiplyScalar(Math.max(0.01, lenNow - 0.15))
    );
    pulseRef.current.position.set(pulsePos.x, pulsePos.y, pulsePos.z);

    if (t.current >= 1 && onDone) onDone();
  });

  return (
    <>
      <mesh ref={cylRef}>
        <cylinderGeometry args={[0.095, 0.095, 1, 32]} />
        <meshStandardMaterial
          color={BOND_COLOR}
          emissive={BOND_COLOR}
          emissiveIntensity={0.9}
        />
      </mesh>
      <mesh ref={pulseRef}>
        <sphereGeometry args={[0.12, 24, 24]} />
        <meshStandardMaterial
          color={0xffffcc}
          emissive={0xffffcc}
          emissiveIntensity={1.8}
        />
      </mesh>
    </>
  );
}



// Geometry map with string keys
const geometryMap = {
  "h-h": "H 0 0 0; H 0 0 0.735",         // H2
  "f-h": "H 0 0 0; F 0 0 0.92",         // HF
  "h-li": "Li 0 0 0; H 0 0 1.60",       // LiH
  "o-o": "O 0 0 0; O 0 0 1.21",         // O2
  "n-n": "N 0 0 0; N 0 0 1.10",         // N2
  "c-o": "C 0 0 0; O 0 0 1.13",          // CO
  "cl-h": "H 0 0 0; Cl 0 0 1.27",       // HCl
};
function makeKey(arr) {
  return arr.map(atom => atom.toLowerCase()).sort().join("-");
}

// Function to find geometry
function findGeometry(arr) {
  const key = makeKey(arr);
  return geometryMap[key] || null;
}

/* ============ Main App ============ */
export default function App() {
  const [atoms, setAtoms] = useState([]);
  const [bonds, setBonds] = useState([]);
  const [selected, setSelected] = useState([]);
  const [search, setSearch] = useState("");
  const [bondInfo, setBondInfo] = useState([]);
  const [energy, setEnergy] = useState(null);
  const [loading, setLoading] = useState(false);

  function addAtom(el) {
    if (!SEARCHABLE.includes(el)) return;
    const id = crypto.randomUUID();
    const compoundId = crypto.randomUUID();
    const atom = { id, el, pos: [0, 0, 0], compoundId };
    setAtoms((prev) => [...prev, atom]);
    setSearch("");
  }

  function toggleSelect(id) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  }

  const getAtom = (id) => atoms.find((a) => a.id === id);
  const bondsOf = (id) => bonds.filter((b) => b.aId === id || b.bId === id);

  function createBond() {
    if (selected.length !== 2) return;
    let central = getAtom(selected[0]);
    let other = getAtom(selected[1]);
    if (!central || !other) return;

    const aroundCount = bondsOf(central.id).length;
    const dir = nextDirection(central.el, aroundCount);
    const targetPos = new THREE.Vector3(...central.pos).add(
      dir.multiplyScalar(R_BOND)
    );

    setAtoms((prev) =>
      prev.map((a) =>
        a.id === other.id
          ? {
              ...a,
              pos: [targetPos.x, targetPos.y, targetPos.z],
              anchored: true,
              compoundId: central.compoundId,
            }
          : a.compoundId === other.compoundId
          ? { ...a, compoundId: central.compoundId }
          : a
      )
    );

    other = { ...other, pos: [targetPos.x, targetPos.y, targetPos.z] };

    const bondId = crypto.randomUUID();
    setBonds((prev) => [
      ...prev,
      { id: bondId, aId: central.id, bId: other.id, animated: false },
    ]);

    const L = new THREE.Vector3(...central.pos).distanceTo(
      new THREE.Vector3(...other.pos)
    );

    const related = bondsOf(central.id).map((b) =>
      b.aId === central.id ? getAtom(b.bId) : getAtom(b.aId)
    );
    let angles = [];
    if (related.length >= 1) {
      related.forEach((atomX) => {
        const angle = calculateAngle(
          { x: atomX.pos[0], y: atomX.pos[1], z: atomX.pos[2] },
          { x: central.pos[0], y: central.pos[1], z: central.pos[2] },
          { x: other.pos[0], y: other.pos[1], z: other.pos[2] }
        );
        console.log(angle)
        angles.push(`${central.el}-${atomX.el}-${other.el}: ${angle.toFixed(1)}°`);
      });
    }

    setBondInfo((prev) => [
      ...prev,
      {
        pair: `${central.el}-${other.el}`,
        length: L.toFixed(2),
        type: "Single",
        angles,
      },
    ]);

    setSelected([]);
  }

  function clearBonds() {
    setAtoms([]);
    setBonds([]);
    setBondInfo([]);
    setSelected([]);
    setEnergy(null);
  }

  async function validateMolecule() {
    if (atoms.length === 0) return;
    window.atoms = atoms
    setLoading(true);
    try {
      const geometry = findGeometry(atoms.map(a => a.el));
  console.log(geometry)
  const query = `${API_BASE}ground_state_energy?geometry=${encodeURIComponent(geometry)}`
  console.log(query)
      const res = await fetch(
        query
      );
      const data = await res.json();
      setEnergy(data.energy || "Unavailable");
    } catch (err) {
      console.error("Validation failed:", err);
      setEnergy("Error fetching energy");
    }
    setLoading(false);
  }

  const compounds = [...new Set(atoms.map((a) => a.compoundId))];
  const compoundOffsets = {};
  compounds.forEach((cid, i) => {
    compoundOffsets[cid] = [evenSpreadX(compounds.length, i, 10), 0, 0];
  });
  const shiftedPos = (atom) => {
    const off = compoundOffsets[atom.compoundId] || [0, 0, 0];
    return [atom.pos[0] + off[0], atom.pos[1] + off[1], atom.pos[2] + off[2]];
  };

  function Bonds() {
    return (
      <>
        {bonds.map((bd) => {
          const A = getAtom(bd.aId);
          const B = getAtom(bd.bId);
          if (!A || !B) return null;
          const from = shiftedPos(A);
          const to = shiftedPos(B);

          if (!bd.animated) {
            return (
              <GrowingBond
                key={`anim-${bd.id}`}
                from={from}
                to={to}
                onDone={() =>
                  setBonds((prev) =>
                    prev.map((b) =>
                      b.id === bd.id ? { ...b, animated: true } : b
                    )
                  )
                }
              />
            );
          }

          const dir = new THREE.Vector3(...to).sub(new THREE.Vector3(...from));
          const L = dir.length();
          const u = unit(dir);
          const quat = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            u
          );
          const mid = new THREE.Vector3(...from).add(u.multiplyScalar(L / 2));

          return (
            <mesh key={`static-${bd.id}`} position={mid} quaternion={quat}>
              <cylinderGeometry args={[0.095, 0.095, L, 32]} />
              <meshStandardMaterial color={BOND_COLOR} />
            </mesh>
          );
        })}
      </>
    );
  }

  /* ============================ UI & Scene ============================ */
  return (
    <div
      style={{
        height: "100vh",
        width: "100vw",
        background: "linear-gradient(135deg,#0f2027,#203a43,#2c5364)",
      }}
    >
      <Canvas shadows camera={{ position: [0, 0, 13], fov: 55 }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[7, 9, 5]} intensity={0.95} castShadow />
        {atoms.map((a) => (
          <Atom
            key={a.id}
            atom={a}
            selected={selected.includes(a.id)}
            onClick={toggleSelect}
            shiftedPos={shiftedPos(a)}
          />
        ))}
        <Bonds />
        <OrbitControls enablePan enableZoom />
      </Canvas>

      {/* Bottom Control Bar */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          padding: "14px 16px",
          display: "flex",
          gap: 10,
          justifyContent: "center",
          alignItems: "center",
          backdropFilter: "blur(10px)",
          background:
            "linear-gradient(180deg, rgba(12,18,24,0.0), rgba(12,18,24,0.6))",
        }}
      >
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value.trim())}
          onKeyDown={(e) => e.key === "Enter" && addAtom(search)}
          placeholder="Search atom: N, H, C, O, F, Li"
          style={{
            width: "min(540px, 70vw)",
            padding: "12px 14px",
            fontSize: 16,
            color: "#eaf2f7",
            background: "rgba(20,30,40,0.88)",
            border: "1px solid #00ffcc55",
            borderRadius: 12,
            outline: "none",
          }}
        />
        <button onClick={() => addAtom(search)} style={btn("#00ffcc")}>
          Add
        </button>
        <button onClick={createBond} style={btn("#ffd166")}>
          Bond
        </button>
        <button onClick={validateMolecule} style={btn("#4dabf7")}>
          {loading ? "Validating..." : "Validate"}
        </button>
        <button onClick={clearBonds} style={btn("#ff6b6b")}>
          Clear
        </button>
      </div>

      {/* Right Info Panel */}
            {/* Right Info Panel */}
      <div
        style={{
          position: "absolute",
          top: 18,
          right: 18,
          width: "min(340px, 35vw)",
          background: "rgba(0,0,0,0.55)",
          border: "1px solid #00ffcc55",
          borderRadius: 14,
          padding: 14,
          color: "#eaf2f7",
        }}
      >
        <div
          style={{
            fontWeight: 800,
            fontSize: 18,
            color: "#00ffcc",
            marginBottom: 12,
          }}
        >
          Bond Information
        </div>

        {bondInfo.length === 0 ? (
          <div>No bonds yet.</div>
        ) : (
          bondInfo.map((info, i) => (
            <div
              key={i}
              style={{
                marginBottom: 12,
                padding: "8px",
                borderRadius: 8,
                background: "rgba(0,255,204,0.08)",
              }}
            >
              <div style={{ fontWeight: 700, color: "#ffd166" }}>
                {info.pair}
              </div>
              <div>1
                {info.length} Å — <i>{info.type}</i>
              </div>
              {info.angles &&
                info.angles.map((a, idx) => (
                  <div
                    key={idx}
                    style={{
                      fontSize: 13,
                      fontStyle: "italic",
                      marginLeft: 8,
                    }}
                  >
                    {a}
                  </div>
                ))}
            </div>
          ))
        )}

        {energy && (
          <div
            style={{
              marginTop: 16,
              padding: "10px",
              borderRadius: 10,
              background: "rgba(50, 150, 250, 0.15)",
              fontSize: 15,
              fontWeight: 600,
              color: "#4dabf7",
            }}
          >
            Ground State Energy: {energy.vqe}
          </div>
        )}
      </div>
      </div>
  // eslint-disable-next-line no-unreachable
  );         {/* ✅ Close return(...) */}
}            {/* ✅ Close App component */}

/* =========================
   Styled Button Helper
   ========================= */
function btn(color) {
  return {
    padding: "10px 18px",
    fontSize: 15,
    fontWeight: 600,
    color: "#fff",
    background: color,
    border: "none",
    borderRadius: 10,
    cursor: "pointer",
    transition: "all 0.25s ease",
    boxShadow: `0 0 12px ${color}55`,
  };
}

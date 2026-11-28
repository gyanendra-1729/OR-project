// Frontend logic tests for Scenario 3 & Scenario 5

function handleTotalChange(allocation, newTotal) {
  const clamped = Math.max(1, Math.min(15, Number(newTotal) || 1));
  if (!allocation || allocation.length === 0) return allocation;

  const currentSum = allocation.reduce((a, b) => a + b, 0);
  let next;
  if (currentSum === 0) {
    next = new Array(allocation.length).fill(0);
    for (let i = 0; i < clamped; i++) {
      next[i % next.length] += 1;
    }
  } else {
    next = allocation.map((c) => Math.floor((c * clamped) / currentSum));
    let diff = clamped - next.reduce((a, b) => a + b, 0);
    let idx = 0;
    while (diff > 0) {
      next[idx % next.length] += 1;
      idx += 1;
      diff -= 1;
    }
    while (diff < 0) {
      const i = next.findIndex((v) => v > 0);
      if (i === -1) break;
      next[i] -= 1;
      diff += 1;
    }
  }
  return { clamped, next, sum: next.reduce((a, b) => a + b, 0) };
}

console.log("=" .repeat(60));
console.log("SCENARIO 3: Extreme Ambulance Counts (c = 1 and c = 15)");
console.log("=" .repeat(60));

const initialAlloc = [1, 1, 1, 1, 1, 1];

// Boundary 1: c = 1
const res1 = handleTotalChange(initialAlloc, 1);
console.log("c = 1 Result:", res1);
if (res1.sum !== 1) throw new Error("Sum is not 1");
if (res1.next.some(x => x < 0 || isNaN(x))) throw new Error("Contains NaN or negative!");

// Boundary 2: c = 15
const res15 = handleTotalChange(initialAlloc, 15);
console.log("c = 15 Result:", res15);
if (res15.sum !== 15) throw new Error("Sum is not 15");
if (res15.next.some(x => x < 0 || isNaN(x))) throw new Error("Contains NaN or negative!");

// Boundary 3: all values from 1 to 15
for (let c = 1; c <= 15; c++) {
  const r = handleTotalChange(initialAlloc, c);
  if (r.sum !== c || r.next.some(x => x < 0 || isNaN(x))) {
    throw new Error(`Failed for c=${c}: ${JSON.stringify(r)}`);
  }
}
console.log("All counts 1..15 successfully verified!");

// Boundary 4: Transitioning from [0,0,0,0,0,0] to 1 and to 15
const fromZero1 = handleTotalChange([0, 0, 0, 0, 0, 0], 1);
const fromZero15 = handleTotalChange([0, 0, 0, 0, 0, 0], 15);
if (fromZero1.sum !== 1 || fromZero15.sum !== 15) throw new Error("Zero base transition failed");
console.log("Zero-base transitions verified!");
console.log(">>> SCENARIO 3 PASSED!\n");

console.log("=" .repeat(60));
console.log("SCENARIO 5: Frontend Input Edge Cases & No NaN");
console.log("=" .repeat(60));

// Test totalLambda calculation with invalid, empty, or string inputs
const mockZones = [
  { id: 0, lambda_rate: "" },
  { id: 1, lambda_rate: "abc" },
  { id: 2, lambda_rate: undefined },
  { id: 3, lambda_rate: null },
  { id: 4, lambda_rate: "2.5" },
  { id: 5, lambda_rate: 1.8 },
];

const totalLambda = mockZones
  .reduce((acc, z) => acc + (parseFloat(z.lambda_rate) || 0), 0)
  .toFixed(1);

console.log("Total Lambda with empty/invalid inputs:", totalLambda);
if (isNaN(Number(totalLambda)) || totalLambda === "NaN") throw new Error("totalLambda is NaN!");
if (totalLambda !== "4.3") throw new Error(`Expected 4.3, got ${totalLambda}`);

// Test on-scene sanitization
function sanitizeOnScene(val) {
  return Math.max(5, Math.min(120, parseFloat(val) || 20));
}

console.log("Empty string onScene:", sanitizeOnScene(""));
console.log("NaN string onScene:", sanitizeOnScene("invalid"));
console.log("Negative onScene:", sanitizeOnScene(-5));
console.log("Huge onScene:", sanitizeOnScene(500));
console.log("Normal onScene:", sanitizeOnScene("25"));

if (sanitizeOnScene("") !== 20) throw new Error("Empty did not default to 20");
if (sanitizeOnScene("invalid") !== 20) throw new Error("Invalid did not default to 20");
if (sanitizeOnScene(-5) !== 5) throw new Error("Negative did not clamp to 5");
if (sanitizeOnScene(500) !== 120) throw new Error("Huge did not clamp to 120");
if (sanitizeOnScene("25") !== 25) throw new Error("Normal did not parse to 25");

console.log(">>> SCENARIO 5 PASSED!\n");

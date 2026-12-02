import test from 'node:test';
import assert from 'node:assert/strict';
import earcut, {flatten, deviation} from '../src/earcut.js';
import courtGapRings from './fixtures/court-gap.json' with {type: 'json'};

// Vertex numbering follows the story's corner order:
// 0..3 are the outer rectangle corners, 4..7 are the courtyard corners.
const expectedTriangles = [
    0, 4, 7, // (0,0), (4,3), (4,6)
    5, 4, 0, // (8,3), (4,3), (0,0)
    5, 0, 1, // (8,3), (0,0), (12,0)
    5, 1, 2, // (8,3), (12,0), (12,8)
    3, 0, 7, // (0,8), (0,0), (4,6)
    3, 7, 6, // (0,8), (4,6), (8,6)
    6, 5, 2, // (8,6), (8,3), (12,8)
    6, 2, 3  // (8,6), (12,8), (0,8)
];
const expectedAreas = [6, 6, 18, 16, 16, 4, 6, 12];

const {vertices, holes, dimensions} = flatten(courtGapRings);

function orient(ax, ay, bx, by, cx, cy) {
    return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

function triangleArea(ids) {
    const [a, b, c] = ids.map(i => [vertices[i * dimensions], vertices[i * dimensions + 1]]);
    return Math.abs(orient(a[0], a[1], b[0], b[1], c[0], c[1])) / 2;
}

function containsPoint(point, ids) {
    const [a, b, c] = ids.map(i => [vertices[i * dimensions], vertices[i * dimensions + 1]]);
    const o1 = orient(a[0], a[1], b[0], b[1], point[0], point[1]);
    const o2 = orient(b[0], b[1], c[0], c[1], point[0], point[1]);
    const o3 = orient(c[0], c[1], a[0], a[1], point[0], point[1]);
    return (o1 >= 0 && o2 >= 0 && o3 >= 0) || (o1 <= 0 && o2 <= 0 && o3 <= 0);
}

function squaredDistance(p, i) {
    const x = vertices[i * dimensions];
    const y = vertices[i * dimensions + 1];
    return (p[0] - x) ** 2 + (p[1] - y) ** 2;
}

test('court-gap fixture uses the specified outer ring and hole', () => {
    assert.deepEqual(courtGapRings, [
        [[0, 0], [12, 0], [12, 8], [0, 8]],
        [[4, 3], [8, 3], [8, 6], [4, 6]]
    ]);
    assert.deepEqual(holes, [4]);
    assert.equal(dimensions, 2);
});

test('court-gap triangulates to the eight pieces in the specified order', () => {
    const triangles = earcut(vertices, holes, dimensions);

    assert.deepEqual(triangles, expectedTriangles);
    assert.equal(triangles.length, 24);
    assert.equal(deviation(vertices, holes, dimensions, triangles), 0);

    const areas = [];
    for (let k = 0; k < expectedTriangles.length; k += 3) {
        areas.push(triangleArea(expectedTriangles.slice(k, k + 3)));
    }

    assert.deepEqual(areas, expectedAreas);
    assert.equal(areas.reduce((sum, area) => sum + area, 0), 84);
});

test('court-gap points stay in the hole or the stated board tile', () => {
    const holeCenter = [6, 4];
    for (let k = 0; k < 8; k++) {
        const ids = expectedTriangles.slice(k * 3, k * 3 + 3);
        assert.equal(containsPoint(holeCenter, ids), false, `hole center in tile ${k + 1}`);
    }

    // (2,4) is inside the fifth listed tile: (0,8), (0,0), (4,6).
    assert.equal(containsPoint([2, 4], expectedTriangles.slice(12, 15)), true);

    assert.deepEqual([4, 5, 6, 7].map(i => squaredDistance(holeCenter, i)), [5, 5, 8, 8]);
    assert.equal([4, 5, 6, 7].reduce((sum, i) => sum + squaredDistance(holeCenter, i), 0), 26);

    assert.equal(squaredDistance([2, 4], 0), 20);
    assert.equal(squaredDistance([2, 4], 4), 5);
    assert.equal(squaredDistance([2, 4], 0) - squaredDistance([2, 4], 4), 15);
});

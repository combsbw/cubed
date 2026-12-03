/* Computer-generated algorithms (meet-in-the-middle search, verified). */
(function (root) {
  root.GENALGS = {
"cll": {
"U": [
"R' F U' R U' R' U2 F2 R",
"R2 F2 R' U2 R F2 R' U2 R'",
"R2 U R' U' R2 U' F' U2 F",
"R2 U' R F2 R' U R F2 R",
"R' F2 U' R U' R' U F2 U R",
"R F R F' U' R'"
],
"T": [
"R' U R' F U' R U F2 R2",
"R U2 R F2 R' U2 R F2 R2",
"R' U R U2 F R2 F'",
"R2 U' R' U R2 U' F R' F'",
"R' U' R U F R F'",
"R2 U2 R' U' R' F' U F U' R2"
],
"S": [
"R' U2 R U R' U R",
"R2 F R' U2 F' U2 R F' R2",
"R U' R' F R' F' R",
"F R' F' R U2 R U2 R'",
"R' U2 R U2 R F' U' F",
"R2 U' R' U2 R F' U2 F R'"
],
"L": [
"R2 U' R U2 R' U2 R U' R2",
"R' U2 F' U F U2 R",
"R' U2 R' U' F R2 F' U R2",
"F' U2 F U R2 U R U' R2",
"R' U R U F R' F'",
"R' F' R2 U2 R' F' R U2 R'"
],
"AS": [
"R' U' R U' R' U2 R",
"R' U R F' U F R'",
"R2 F R' U2 F U2 R F' R2",
"R U2 R' U2 R' F R F'",
"F' R U R' U2 R' F2 R",
"R2 U R U2 R' F R2 F' R"
],
"Pi": [
"R U2 R2 U' R2 U R2 U2 R'",
"R U2 R' F2 U2 R U' R' U' F2",
"R2 U2 F' R' U2 R' U2 R' F'",
"F' U' F R2 U2 R' U' R2 U' R2",
"F2 U R U R' U2 F2 R U2 R'",
"R2 U F2 R' U2 R F2 U' R2"
],
"H": [
"R2 U2 R U2 R2",
"F U2 R' U2 R' U2 R U2 F'",
"R2 U' R2 U' R' U2 R2 F R' F'",
"F2 R' F2 R2 U2 R' F2"
],
"O": [
"R2 F2 R' U' R F2 R' U R'",
"F2 U' R U' R' U F2 U R U R'"
]
},
"eg1": {
"O": [
"R2 F2 R' F' R F2 R' U F'",
"F2 U' R2 U2 F2 U' F2",
"F' U R' U2 R U' F"
],
"U": [
"R' F2 R' U2 R' U' R2 F2",
"F2 R U' R' U R' F U F",
"R2 F' U2 F U' R2 U2 R'",
"R2 U R' U2 R' F' U' F",
"R' U2 F R2 F' U2 R",
"R' U2 R' U2 R' U' R2"
],
"T": [
"F2 R2 U R U2 R F2 R",
"F R2 F R2 U' R' U R' F",
"R' F U R2 U F R2 F",
"R2 F' U R' U R' F2 U2 F'",
"F2 R U' R' U2 R' U F",
"F R' F2 U R' U2 R F"
],
"S": [
"R' F U2 R2 F R'",
"F2 R F' U R' F U' R2",
"R2 U R U F R2 F' U R2",
"F R' F' R2 U2 R U' R2",
"R2 U' R' F U2 R2 U F",
"F R' F2 U2 F R2 U R"
],
"L": [
"F2 U' R' U2 F U' F' U R'",
"F' U' R U2 R U R' F2",
"R' U F2 U' R' U R2 F'",
"R' U2 R' F R2 F' U' R",
"F' R2 F' U' R2 U' F' R",
"R U2 R' U R2 U' R U' R"
],
"AS": [
"R F' R2 U2 F' R",
"R2 U' R' U' F' U2 F U' R2",
"F2 R' U F' U F' U R2",
"R' U2 R' U R2 F' U2 F",
"F' U F R2 U2 R' U R2",
"F R' U2 F R2 F U' R"
],
"Pi": [
"R' F' U2 R2 F R2 F R",
"R U' R' F R' U2 R2 F R'",
"R2 U R' F R F' U R'",
"R F' U R' F2 U R F",
"R' U2 R2 F R' F' R U R'",
"F' U F2 R' F2 U F"
],
"H": [
"R' F2 R' U R F' R F'",
"R' U2 R' U F' U' F R'",
"F' R' U' F2 R U' F R'",
"R U2 R' F' U2 F2 R F' R'"
]
},
"eg2": {
"O": [
"F R' U2 R' U' R' F U2 R U' R",
"R U' R F2 R' U R'",
"R2 F2 R2"
],
"U": [
"F U R U' R' F R2 F2",
"F R U' R U' R' U2 R2 U' F'",
"R2 F2 U' R' U F R F' R",
"R2 F2 R' U' R' U2 F' U2 F",
"R U R' U2 R2 F2 R' U' R'",
"R2 U2 R' U R' U F' R U' R"
],
"T": [
"F2 R2 F' R U R' U' F'",
"F U' R2 U2 R' U R' U R' F'",
"F U' R2 U' R' U R2 F'",
"R U2 R F2 R' U2 R'",
"F' U R2 U F R' U2 F",
"R2 U' R' U F' R U' R"
],
"S": [
"F U' R2 U' R' U2 R U' R2 F'",
"F' R' U R' U2 F R' U R'",
"R U2 R' F2 R' U R' F",
"F U R F' U' R2 F R2",
"R2 F U2 R' U' R U F",
"R2 F2 R' U R' U R U2 R'"
],
"L": [
"R U' R F' R' F' U R2 U' R",
"F' U2 R F' U' R2 U' F",
"R U' R' U' F' U F' R2 F2",
"R' U F2 R' U' R' F U' F2",
"F U2 R' U R U2 R F'",
"R' F' U2 R U2 R' F2 U R"
],
"AS": [
"F' R' U' R' U2 R' U' F U2 R'",
"F' R U' R F2 R U2 R'",
"R U R' U F2 R' U R' F",
"F2 R U2 F' U R' F' R'",
"F' U' R' U R' U2 F R2",
"R' U' R U' R' U2 R' F2 R2"
],
"Pi": [
"R U' R2 U' F2 R' U2 R' F",
"R U2 R' U R2 F2 R' U' R'",
"R' F U' R U R' F2 U2 R",
"R U' F2 R' U2 R' F U2 F",
"R U R' U R2 F2 R' U2 R'",
"R' U2 R2 U' R' F2 R2 F'"
],
"H": [
"F2 R F2 R2 U2 R' F2",
"R' F2 U2 R U' R' F U' R",
"R' U2 R' F R2 F R2 U F'",
"R2 F2 U2 R U2 R2"
]
},
"mep": [
{
"name": "3-cycles",
"algs": [
[
"EP 1",
"R' U' R U' R' U2 R"
],
[
"EP 2",
"R U2' R' U' R U2' R'"
]
]
},
{
"name": "Double swaps",
"algs": [
[
"EP 3",
"R' U' R U' R' U R U2' R' U2' R"
]
]
}
],
"mco": [
{
"name": "3 corners oriented",
"algs": [
[
"CO 1",
"R U R' U2 R' U2' R2 U' R2' U2' R"
],
[
"CO 2",
"R2 U R2' U R' U' R2' U' R2 U2 R"
],
[
"CO 3",
"R U2' R2 U2' R2' U' R' U R2' U2 R2"
],
[
"CO 4",
"R U2 R2 U' R2' U' R' U R2' U R2"
]
]
},
{
"name": "2 corners oriented",
"algs": [
[
"CO 5",
"R' U' R U' R U R2' U R2 U2' R'"
],
[
"CO 6",
"R U2' R2' U2' R2 U' R' U R' U2 R"
],
[
"CO 7",
"R' U2' R U' R U R2' U2 R2 U2 R'"
],
[
"CO 8",
"R U2 R2' U' R2 U' R' U R' U R"
]
]
},
{
"name": "1 corner oriented",
"algs": [
[
"CO 9",
"R U2' R' U2' R' U2 R2 U2 R2' U R"
],
[
"CO 10",
"R U R U R' U R' U' R2 U' R2' U2 R U2 R'"
],
[
"CO 11",
"R' U2 R U R U R2' U R U R U2 R'"
],
[
"CO 12",
"R U2' R' U' R U2' R2' U2 R U R' U2 R"
],
[
"CO 13",
"R2' U2 R U R U2' R' U R' U' R2 U2 R2' U2 R2"
],
[
"CO 14",
"R U R2' U2 R2 U2 R' U2' R' U2' R"
]
]
},
{
"name": "0 corners oriented",
"algs": [
[
"CO 15",
"R' U2 R2 U R' U' R' U2' R U2' R U2 R'"
],
[
"CO 16",
"R U2' R' U2' R U' R2' U' R U2' R' U2' R"
]
]
}
],
"mcp": [
{
"name": "3-cycles",
"algs": [
[
"CP 1",
"R' U2' R2 U2' R' U2 R' U R U2 R U2' R2' U R"
],
[
"CP 2",
"R U2' R2 U' R2' U' R' U R2' U R2 U2' R U' R'"
],
[
"CP 3",
"R' U2 R2 U2' R' U2 R' U R U2 R U2' R2' U2 R"
],
[
"CP 4",
"R' U2 R' U2' R2 U R U R2' U2 R2 U2 R2 U2' R U2 R"
],
[
"CP 5",
"R U' R2 U' R2' U' R' U R2' U R2 U2' R U2' R'"
],
[
"CP 6",
"R2 U2' R2' U' R2 U R2' U' R2 U R2' U' R2 U2' R2'"
],
[
"CP 7",
"R2 U2 R2' U R2 U' R2' U R2 U' R2' U R2 U2 R2'"
]
]
},
{
"name": "Two-step (two 3-cycles)",
"algs": [
[
"CP 8",
"(R' U2 R2 U2' R' U2 R' U R U2 R U2' R2' U2 R) (R2 U2' R2' U' R2 U R2' U' R2 U R2' U' R2 U2' R2')"
],
[
"CP 9",
"(R' U2' R2 U2' R' U2 R' U R U2 R U2' R2' U R) (R' U2' R2 U2 R' U2' R' U' R U2' R U2 R2' U2' R)"
],
[
"CP 10",
"(R' U2' R2 U2' R' U2 R' U R U2 R U2' R2' U R) (R U R' U2 R2' U' R2 U' R U R2 U R2' U2 R')"
],
[
"CP 11",
"(R' U2' R2 U2' R' U2 R' U R U2 R U2' R2' U R) (R U2' R2 U' R2' U' R' U R2' U R2 U2' R U' R')"
],
[
"CP 12",
"(R' U2' R2 U2' R' U2 R' U R U2 R U2' R2' U R) (R' DR' R U2 R' DR R U' R' DR' R U' R' DR R)"
],
[
"CP 13",
"(R' U2 R2 U2' R' U2 R' U R U2 R U2' R2' U2 R) (R U2 R' U2 R2' U' R2 U' R U R2 U R2' U R')"
],
[
"CP 14",
"(R U' R2 U' R2' U' R' U R2' U R2 U2' R U2' R') (R' U2' R2 U2 R' U2' R' U' R U2' R U2 R2' U2' R)"
],
[
"CP 15",
"(R U2' R2 U' R2' U' R' U R2' U R2 U2' R U' R') (R' U' R2 U2 R' U2' R' U' R U2' R U2 R2' U2 R)"
]
]
}
]
};
  if (typeof module !== 'undefined') module.exports = root.GENALGS;
})(typeof window !== 'undefined' ? window : globalThis);

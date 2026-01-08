/*
 * ATTENTION: An "eval-source-map" devtool has been used.
 * This devtool is neither made for production nor for readable output files.
 * It uses "eval()" calls to create a separate source file with attached SourceMaps in the browser devtools.
 * If you are trying to read the output file, select a different devtool (https://webpack.js.org/configuration/devtool/)
 * or disable the default devtool with "devtool: false".
 * If you are looking for production-ready output files, see mode: "production" (https://webpack.js.org/configuration/mode/).
 */
(() => {
var exports = {};
exports.id = "pages/_app";
exports.ids = ["pages/_app"];
exports.modules = {

/***/ "./pages/_app.tsx":
/*!************************!*\
  !*** ./pages/_app.tsx ***!
  \************************/
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

"use strict";
eval("__webpack_require__.r(__webpack_exports__);\n/* harmony export */ __webpack_require__.d(__webpack_exports__, {\n/* harmony export */   \"default\": () => (/* binding */ App)\n/* harmony export */ });\n/* harmony import */ var react_jsx_dev_runtime__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! react/jsx-dev-runtime */ \"react/jsx-dev-runtime\");\n/* harmony import */ var react_jsx_dev_runtime__WEBPACK_IMPORTED_MODULE_0___default = /*#__PURE__*/__webpack_require__.n(react_jsx_dev_runtime__WEBPACK_IMPORTED_MODULE_0__);\n/* harmony import */ var next_head__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! next/head */ \"next/head\");\n/* harmony import */ var next_head__WEBPACK_IMPORTED_MODULE_1___default = /*#__PURE__*/__webpack_require__.n(next_head__WEBPACK_IMPORTED_MODULE_1__);\n/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_2__ = __webpack_require__(/*! react */ \"react\");\n/* harmony import */ var react__WEBPACK_IMPORTED_MODULE_2___default = /*#__PURE__*/__webpack_require__.n(react__WEBPACK_IMPORTED_MODULE_2__);\n/* harmony import */ var _styles_globals_css__WEBPACK_IMPORTED_MODULE_3__ = __webpack_require__(/*! ../styles/globals.css */ \"./styles/globals.css\");\n/* harmony import */ var _styles_globals_css__WEBPACK_IMPORTED_MODULE_3___default = /*#__PURE__*/__webpack_require__.n(_styles_globals_css__WEBPACK_IMPORTED_MODULE_3__);\n\n\n\n\nconst BOOT_KEY = \"safepass_boot_id\";\nconst RESET_KEYS = [\n    \"safepass_demo\",\n    \"safepass_issuer\",\n    \"safepass_registered\",\n    \"safepass_community_session\",\n    \"safepass_aid_session\",\n    \"safepass_community_queue\"\n];\nfunction App({ Component, pageProps }) {\n    (0,react__WEBPACK_IMPORTED_MODULE_2__.useEffect)(()=>{\n        const checkBoot = async ()=>{\n            try {\n                const host = window.location.hostname;\n                const bootUrl = `${window.location.protocol}//${host}:4000/meta/boot`;\n                const response = await fetch(bootUrl);\n                if (!response.ok) return;\n                const data = await response.json();\n                if (!data.bootId) return;\n                const previous = localStorage.getItem(BOOT_KEY);\n                if (previous !== data.bootId) {\n                    RESET_KEYS.forEach((key)=>localStorage.removeItem(key));\n                    localStorage.setItem(BOOT_KEY, data.bootId);\n                }\n            } catch  {\n            // Ignore boot check if backend is offline.\n            }\n        };\n        checkBoot();\n    }, []);\n    return /*#__PURE__*/ (0,react_jsx_dev_runtime__WEBPACK_IMPORTED_MODULE_0__.jsxDEV)(react_jsx_dev_runtime__WEBPACK_IMPORTED_MODULE_0__.Fragment, {\n        children: [\n            /*#__PURE__*/ (0,react_jsx_dev_runtime__WEBPACK_IMPORTED_MODULE_0__.jsxDEV)((next_head__WEBPACK_IMPORTED_MODULE_1___default()), {\n                children: /*#__PURE__*/ (0,react_jsx_dev_runtime__WEBPACK_IMPORTED_MODULE_0__.jsxDEV)(\"link\", {\n                    rel: \"icon\",\n                    href: \"/favicon.svg\"\n                }, void 0, false, {\n                    fileName: \"C:\\\\Users\\\\taygu\\\\Downloads\\\\safepass\\\\apps\\\\dashboard\\\\pages\\\\_app.tsx\",\n                    lineNumber: 41,\n                    columnNumber: 9\n                }, this)\n            }, void 0, false, {\n                fileName: \"C:\\\\Users\\\\taygu\\\\Downloads\\\\safepass\\\\apps\\\\dashboard\\\\pages\\\\_app.tsx\",\n                lineNumber: 40,\n                columnNumber: 7\n            }, this),\n            /*#__PURE__*/ (0,react_jsx_dev_runtime__WEBPACK_IMPORTED_MODULE_0__.jsxDEV)(Component, {\n                ...pageProps\n            }, void 0, false, {\n                fileName: \"C:\\\\Users\\\\taygu\\\\Downloads\\\\safepass\\\\apps\\\\dashboard\\\\pages\\\\_app.tsx\",\n                lineNumber: 43,\n                columnNumber: 7\n            }, this)\n        ]\n    }, void 0, true);\n}\n//# sourceURL=[module]\n//# sourceMappingURL=data:application/json;charset=utf-8;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoiLi9wYWdlcy9fYXBwLnRzeCIsIm1hcHBpbmdzIjoiOzs7Ozs7Ozs7Ozs7O0FBQzZCO0FBQ0s7QUFDSDtBQUUvQixNQUFNRSxXQUFXO0FBQ2pCLE1BQU1DLGFBQWE7SUFDakI7SUFDQTtJQUNBO0lBQ0E7SUFDQTtJQUNBO0NBQ0Q7QUFFYyxTQUFTQyxJQUFJLEVBQUVDLFNBQVMsRUFBRUMsU0FBUyxFQUFZO0lBQzVETCxnREFBU0EsQ0FBQztRQUNSLE1BQU1NLFlBQVk7WUFDaEIsSUFBSTtnQkFDRixNQUFNQyxPQUFPQyxPQUFPQyxRQUFRLENBQUNDLFFBQVE7Z0JBQ3JDLE1BQU1DLFVBQVUsQ0FBQyxFQUFFSCxPQUFPQyxRQUFRLENBQUNHLFFBQVEsQ0FBQyxFQUFFLEVBQUVMLEtBQUssZUFBZSxDQUFDO2dCQUNyRSxNQUFNTSxXQUFXLE1BQU1DLE1BQU1IO2dCQUM3QixJQUFJLENBQUNFLFNBQVNFLEVBQUUsRUFBRTtnQkFDbEIsTUFBTUMsT0FBUSxNQUFNSCxTQUFTSSxJQUFJO2dCQUNqQyxJQUFJLENBQUNELEtBQUtFLE1BQU0sRUFBRTtnQkFDbEIsTUFBTUMsV0FBV0MsYUFBYUMsT0FBTyxDQUFDcEI7Z0JBQ3RDLElBQUlrQixhQUFhSCxLQUFLRSxNQUFNLEVBQUU7b0JBQzVCaEIsV0FBV29CLE9BQU8sQ0FBQyxDQUFDQyxNQUFRSCxhQUFhSSxVQUFVLENBQUNEO29CQUNwREgsYUFBYUssT0FBTyxDQUFDeEIsVUFBVWUsS0FBS0UsTUFBTTtnQkFDNUM7WUFDRixFQUFFLE9BQU07WUFDTiwyQ0FBMkM7WUFDN0M7UUFDRjtRQUNBWjtJQUNGLEdBQUcsRUFBRTtJQUVMLHFCQUNFOzswQkFDRSw4REFBQ1Asa0RBQUlBOzBCQUNILDRFQUFDMkI7b0JBQUtDLEtBQUk7b0JBQU9DLE1BQUs7Ozs7Ozs7Ozs7OzBCQUV4Qiw4REFBQ3hCO2dCQUFXLEdBQUdDLFNBQVM7Ozs7Ozs7O0FBRzlCIiwic291cmNlcyI6WyJ3ZWJwYWNrOi8vc2FmZXBhc3MtZGFzaGJvYXJkLy4vcGFnZXMvX2FwcC50c3g/MmZiZSJdLCJzb3VyY2VzQ29udGVudCI6WyJpbXBvcnQgdHlwZSB7IEFwcFByb3BzIH0gZnJvbSBcIm5leHQvYXBwXCI7XG5pbXBvcnQgSGVhZCBmcm9tIFwibmV4dC9oZWFkXCI7XG5pbXBvcnQgeyB1c2VFZmZlY3QgfSBmcm9tIFwicmVhY3RcIjtcbmltcG9ydCBcIi4uL3N0eWxlcy9nbG9iYWxzLmNzc1wiO1xuXG5jb25zdCBCT09UX0tFWSA9IFwic2FmZXBhc3NfYm9vdF9pZFwiO1xuY29uc3QgUkVTRVRfS0VZUyA9IFtcbiAgXCJzYWZlcGFzc19kZW1vXCIsXG4gIFwic2FmZXBhc3NfaXNzdWVyXCIsXG4gIFwic2FmZXBhc3NfcmVnaXN0ZXJlZFwiLFxuICBcInNhZmVwYXNzX2NvbW11bml0eV9zZXNzaW9uXCIsXG4gIFwic2FmZXBhc3NfYWlkX3Nlc3Npb25cIixcbiAgXCJzYWZlcGFzc19jb21tdW5pdHlfcXVldWVcIixcbl07XG5cbmV4cG9ydCBkZWZhdWx0IGZ1bmN0aW9uIEFwcCh7IENvbXBvbmVudCwgcGFnZVByb3BzIH06IEFwcFByb3BzKSB7XG4gIHVzZUVmZmVjdCgoKSA9PiB7XG4gICAgY29uc3QgY2hlY2tCb290ID0gYXN5bmMgKCkgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgaG9zdCA9IHdpbmRvdy5sb2NhdGlvbi5ob3N0bmFtZTtcbiAgICAgICAgY29uc3QgYm9vdFVybCA9IGAke3dpbmRvdy5sb2NhdGlvbi5wcm90b2NvbH0vLyR7aG9zdH06NDAwMC9tZXRhL2Jvb3RgO1xuICAgICAgICBjb25zdCByZXNwb25zZSA9IGF3YWl0IGZldGNoKGJvb3RVcmwpO1xuICAgICAgICBpZiAoIXJlc3BvbnNlLm9rKSByZXR1cm47XG4gICAgICAgIGNvbnN0IGRhdGEgPSAoYXdhaXQgcmVzcG9uc2UuanNvbigpKSBhcyB7IGJvb3RJZD86IHN0cmluZyB9O1xuICAgICAgICBpZiAoIWRhdGEuYm9vdElkKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHByZXZpb3VzID0gbG9jYWxTdG9yYWdlLmdldEl0ZW0oQk9PVF9LRVkpO1xuICAgICAgICBpZiAocHJldmlvdXMgIT09IGRhdGEuYm9vdElkKSB7XG4gICAgICAgICAgUkVTRVRfS0VZUy5mb3JFYWNoKChrZXkpID0+IGxvY2FsU3RvcmFnZS5yZW1vdmVJdGVtKGtleSkpO1xuICAgICAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKEJPT1RfS0VZLCBkYXRhLmJvb3RJZCk7XG4gICAgICAgIH1cbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICAvLyBJZ25vcmUgYm9vdCBjaGVjayBpZiBiYWNrZW5kIGlzIG9mZmxpbmUuXG4gICAgICB9XG4gICAgfTtcbiAgICBjaGVja0Jvb3QoKTtcbiAgfSwgW10pO1xuXG4gIHJldHVybiAoXG4gICAgPD5cbiAgICAgIDxIZWFkPlxuICAgICAgICA8bGluayByZWw9XCJpY29uXCIgaHJlZj1cIi9mYXZpY29uLnN2Z1wiIC8+XG4gICAgICA8L0hlYWQ+XG4gICAgICA8Q29tcG9uZW50IHsuLi5wYWdlUHJvcHN9IC8+XG4gICAgPC8+XG4gICk7XG59XG4iXSwibmFtZXMiOlsiSGVhZCIsInVzZUVmZmVjdCIsIkJPT1RfS0VZIiwiUkVTRVRfS0VZUyIsIkFwcCIsIkNvbXBvbmVudCIsInBhZ2VQcm9wcyIsImNoZWNrQm9vdCIsImhvc3QiLCJ3aW5kb3ciLCJsb2NhdGlvbiIsImhvc3RuYW1lIiwiYm9vdFVybCIsInByb3RvY29sIiwicmVzcG9uc2UiLCJmZXRjaCIsIm9rIiwiZGF0YSIsImpzb24iLCJib290SWQiLCJwcmV2aW91cyIsImxvY2FsU3RvcmFnZSIsImdldEl0ZW0iLCJmb3JFYWNoIiwia2V5IiwicmVtb3ZlSXRlbSIsInNldEl0ZW0iLCJsaW5rIiwicmVsIiwiaHJlZiJdLCJzb3VyY2VSb290IjoiIn0=\n//# sourceURL=webpack-internal:///./pages/_app.tsx\n");

/***/ }),

/***/ "./styles/globals.css":
/*!****************************!*\
  !*** ./styles/globals.css ***!
  \****************************/
/***/ (() => {



/***/ }),

/***/ "next/head":
/*!****************************!*\
  !*** external "next/head" ***!
  \****************************/
/***/ ((module) => {

"use strict";
module.exports = require("next/head");

/***/ }),

/***/ "react":
/*!************************!*\
  !*** external "react" ***!
  \************************/
/***/ ((module) => {

"use strict";
module.exports = require("react");

/***/ }),

/***/ "react/jsx-dev-runtime":
/*!****************************************!*\
  !*** external "react/jsx-dev-runtime" ***!
  \****************************************/
/***/ ((module) => {

"use strict";
module.exports = require("react/jsx-dev-runtime");

/***/ })

};
;

// load runtime
var __webpack_require__ = require("../webpack-runtime.js");
__webpack_require__.C(exports);
var __webpack_exec__ = (moduleId) => (__webpack_require__(__webpack_require__.s = moduleId))
var __webpack_exports__ = (__webpack_exec__("./pages/_app.tsx"));
module.exports = __webpack_exports__;

})();
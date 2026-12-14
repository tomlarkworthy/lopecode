const _3qaziv = async function _1(md,FileAttachment){return(
md`# Reactive Unit Testing and Reporting Framework

<center>
<img width="30%" src=${await FileAttachment(
  "noun_test_2404407.svg"
).url()}></img>
</center>

A test suite that updates as you fix bugs in realtime. Combines with [healthcheck](https://observablehq.com/@endpointservices/healthcheck) to create a CI.

  - Monitorable with [healthcheck](https://observablehq.com/@endpointservices/healthcheck)
  - Followable stack track from failure to implementation
  - filter tests by __regex__
  - rerun tests by pressing enter.
  - Familiar Jest expressions

Only matched tests are run, allowing you to focus on executing individual tests precisely.  


Import the suite
~~~js
    import {createSuite, expect} from '@tomlarkworthy/testing'
~~~

Create the UI
~~~js
    viewof suite = createSuite({
      name: "mySuite",
      timeout_ms: 1000
    })
~~~

Create named tests using [jest expect](https://jestjs.io/docs/en/expect).
~~~js
    suite.test("A passing test", () => {expect(true).toBe(true)})
~~~

See the [example here](https://observablehq.com/@tomlarkworthy/testing-example).


### Change log
- 2024-04-18 Added listenability with suite.viewofResults
- 2021-11-10 Remove TAP link, [healthcheck](https://observablehq.com/@endpointservices/healthcheck) is better. 
- 2020-03-23 TAP reports are now hosted by "orchestrator" cells so can be used to test serverless cell services
- 2020-02-14 Collaberation between [@chonghorizons](https://observablehq.com/@chonghorizons) and [@tomlarkworthy](https://observablehq.com/@tomlarkworthy) to add *timeout_ms* and explicit _done_() callback
`
)};
const _vu8rkc = function _2(md){return(
md`## Lazy loading

You might not want testing to be a static dependancy, you can use something like the following to programatically load the testing library only if some condition is true. (thanks [@mootari](/@mootari) who donated this)
~~~js
testing = {
  const [{ Runtime }, { default: define }] = await Promise.all([
    import(
      "https://cdn.jsdelivr.net/npm/@observablehq/runtime@4/dist/runtime.js"
    ),
    import(\`https://api.observablehq.com/@tomlarkworthy/testing.js?v=3\`)
  ]);
  const module = new Runtime().module(define);
  return Object.fromEntries(
    await Promise.all(
      ["expect", "createSuite"].map((n) => module.value(n).then((v) => [n, v]))
    )
  );
}
~~~

`
)};
const _1qs1dxo = function _createSuite(pseudouuid,Inputs,reconcile,Event,html,HTMLAnchorElement,invalidation){return(
({
  name = "tests", // Set to null to turn of tap report link
  timeout_ms = 30000
} = {}) => {
  const id = pseudouuid();
  const tests = {};
  const results = {};
  const viewofResults = Inputs.input(results);
  var filter = "";
  const regex = () => new RegExp(filter);

  function updateUI() {
    reconcile(document.getElementById(id), generate());
  }

  // from https://spin.atomicobject.com/2020/01/16/timeout-promises-nodejs/
  function promiseWithTimeout(timeoutMs, promise, failureMessage) {
    let timeoutHandle;
    const timeoutPromise = new Promise((resolve, reject) => {
      timeoutHandle = setTimeout(
        () => reject(new Error(failureMessage)),
        timeoutMs
      );
    });
    return Promise.race([promise, timeoutPromise]).then((result) => {
      clearTimeout(timeoutHandle);
      return result;
    });
  }

  async function maybeRunTest(name) {
    if (regex().test(name)) {
      results[name] = undefined;
      updateUI();
      try {
        await promiseWithTimeout(timeout_ms, tests[name](), "Timeout");
        results[name] = "ok";
        viewofResults.dispatchEvent(new Event("input", { bubbles: true }));
        updateUI();
        return results[name];
      } catch (err) {
        results[name] = err;
        viewofResults.dispatchEvent(new Event("input", { bubbles: true }));
        updateUI();
        throw err;
      }
    }
  }

  function filterChange(evt) {
    if (filter !== evt.target.value) {
      filter = evt.target.value;
      updateUI();
    }
    if (evt.keyCode === 13) {
      Object.keys(tests).map((label) => maybeRunTest(label));
    }
  }

  function generate() {
    return html`<div class="testsuite" id=${id}>
        ${name ? html`<h2 id="title{id}">${name}</h2>` : null}
        <a name="testsuite${id}"></a>
        <input key="filter"
          oninput=${(e) => e.stopPropagation()}
          onkeyup=${filterChange}
          value="${filter}"
          placeholder="test filter regex"></input>
        <table key="results" style="max-width: 100%">
          <tr><th>name</th><th>value</th></tr>
          ${Object.keys(results)
            .filter((label) => regex().test(label))
            .sort()
            .map(
              (label) => html.fragment`
                <tr><td>
                  <a href="#testresult${encodeURIComponent(label)}">
                    ${label}
                  </a>
                </td><td>${
                  results[label] ? (results[label] + "").slice(0, 200) : null
                }
                </td></tr>
              `
            )}
        </table>
        <style>
          a[name] { scroll-margin-top: 75px }
        </style>
      </div>`;
  }
  const api = {
    viewofResults: viewofResults,
    results: results,
    test: async (label, fn) => {
      // console.log(`Test scheduled: ${label}`);
      results[label] = undefined;
      const run = async () => {
        // If the user supplies a done handler in the fn, use that
        return fn.length == 1
          ? new Promise(async (resolve, reject) => {
              const done = (error) => {
                if (error) reject(error);
                else resolve();
              };
              try {
                await fn(done);
              } catch (error) {
                reject(error);
              }
            })
          : fn();
      };
      tests[label] = run;
      const result = await maybeRunTest(label);
      const color = result === "ok" ? "green" : "red";
      return html`<div class="testresult" style="font: var(--mono_fonts); color: ${color}; padding: 6px 0;">
        <a name="testresult${encodeURIComponent(label)}"></a>
        ${label}: ${result}
        <a style="float:right" href="#testsuite${id}">goto suite</a>
      </div>`;
    }
  };
  {
    // Navigation widget
    const isLocalLink = (a) =>
      a instanceof HTMLAnchorElement && a.getAttribute("href").match(/^#/);
    const scrollTo = (e) => {
      let l = e.target,
        t;
      if (
        isLocalLink(l) &&
        (t = document.querySelector(`[name="${l.hash.slice(1)}"]`))
      ) {
        e.preventDefault();
        t.scrollIntoView();
      }
    };
    document.addEventListener("click", scrollTo);
    invalidation.then(() => document.removeEventListener("click", scrollTo));
  }

  const view = html`${generate()}`;
  view.value = api;
  return view;
}
)};
const _1wyjmez = function _report(){return(
function report(suite, { timeout = 10000 } = {}) {
  function tap(suite) {
    // Ugly indentation here to avoid whitespace in the TAP report.
    return `TAP version 13
1..${Object.keys(suite.results).length}
${Object.keys(suite.results)
  .sort()
  .map((name, index) => {
    let status = "not ok";
    let details = "";
    if (suite.results[name] === "ok") status = "ok";

    if (status === "not ok") {
      details = `\n  ---\n  message: ${JSON.stringify(
        suite.results[name]
      ).slice(0, 1000)}`;
    }
    return `${status} ${index + 1} - ${name}${details}`;
  })
  .join("\n")}`;
  }
  // This is a bit of a crappy poll loop
  // but its only intended for http handler use
  // https://stackoverflow.com/questions/30505960/use-promise-to-wait-until-polled-condition-is-satisfied
  return new Promise(function (resolve, reject) {
    function waitForResults() {
      if (!Object.values(suite.results).includes(undefined))
        return resolve(tap(suite));
      setTimeout(waitForResults, 100);
    }
    setTimeout(waitForResults, 1000);
  });
}
)};
const _9zzhks = function _5(md){return(
md`## Test Suite UI`
)};
const _1kpnoy = function _suite(createSuite){return(
createSuite({
  timeout_ms: 5000
})
)};
const _1heh2ju = (G, _) => G.input(_);
const _1uq54nv = function _7(md){return(
md`#### The report links to an always on TAP report`
)};
const _k741y1 = async function _8(html,report,suite){return(
html`<pre>${await report(suite)}</pre>`
)};
const _1soo9dn = function _9(md){return(
md`## Some Tests`
)};
const _1afvpql = function _10(suite,expect){return(
suite.test("sync pass", () => expect(true).toBe(true))
)};
const _taxfzz = function _11(md){return(
md`#### Demo of what a failing test looks like`
)};
const _13mfpvz = function _12(suite,expect){return(
suite.test("sync fail", () => expect(true).toBe(false))
)};
const _htyc7x = function _13(suite,expect){return(
suite.test("throw exception", () => {
  console.log("Run: Throws exception")
  expect(() => {
    throw new Error("Expected exception");
  }).toThrow();
})
)};
const _1kme4xu = function _14(suite){return(
suite.test("asyncORIG - original function", async () => {
  console.log("Run: async function")
  await new Promise(resolve => setTimeout(resolve, 500));
  return "foo2"
})
)};
const _zxguss = function _15(md){return(
md`### Some more async function tests

added by @chonghorizons, Feb2021`
)};
const _crckvh = function _16(md){return(
md`#### Demo of timeout`
)};
const _29vwid = function _17(suite){return(
suite.test("async0 - should fail, no resolve", async () => {
  console.log("Run: async function")
//  await new Promise(resolve => setTimeout(resolve, 1000));
  await new Promise( resolve => {});
})
)};
const _8gqknq = function _18(suite,expect){return(
suite.test("async1 check returned data", async () => {
  await new Promise(resolve => setTimeout(()=>resolve("foo"), 1000))
    .then(data => {
    expect(data).toBe("foo");
  })
})
)};
const _3zdohv = function _19(md){return(
md`#### Demo of not calling _done_ will timeout`
)};
const _7l18m0 = function _20(suite){return(
suite.test("async2 function hanging example, should fail", done => {
  
})
)};
const _1vi04ll = function _21(md){return(
md`#### Demo of _done_ param is propogated as an error`
)};
const _1mgachg = function _22(suite){return(
suite.test("done arg is an error", done => {
  done(new Error("Not an error really"));
})
)};
const _1ccbnkv = function _23(md){return(
md`#### Demo of normal errors will fail a test with _done_`
)};
const _6sui9g = function _24(suite,expect){return(
suite.test("Failure with done raises error", async done => {
  expect(true).toBe(false);
})
)};
const _1lcud8y = function _25(suite,expect){return(
suite.test("async4: the data is peanut butter", () => {
  const fetchData = () => new Promise((resolve) => resolve("peanut butter"));
  return fetchData().then((data) => {
    expect(data).toBe("peanut butter");
  });
})
)};
const _1qeiose = function _26(md){return(
md`## Results are listenable`
)};
const _14253ef = function _27(suite){return(
suite.viewofResults.value
)};
const _a0av9p = function _html(htl){return(
htl.html
)};
const _18mm5jz = function _pseudouuid(){return(
() => Math.random().toString(16).substring(3)
)};
const _giccv1 = function _expect(JEST_EXPECT_STANDALONE_VERSION)
{
  // The bundle assigns window.expect. Loaded by <script> rather than the `require`
  // builtin: notebook-kit's stdlib (new.observablehq.com) does not have one.
  if (window.expect) return window.expect;
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://cdn.jsdelivr.net/npm/jest-expect-standalone@${ JEST_EXPECT_STANDALONE_VERSION }/dist/expect.min.js`;
    script.onload = () => window.expect ? resolve(window.expect) : reject(new Error("jest-expect-standalone loaded but set no window.expect"));
    script.onerror = () => reject(new Error("could not load jest-expect-standalone"));
    document.head.appendChild(script);
  });
};
const _1t4mzlg = function _JEST_EXPECT_STANDALONE_VERSION(){return(
"24.0.2"
)};
const _b0bm89 = function _35(footer){return(
footer
)};

export default function define(runtime, observer) {
  const main = runtime.module();
  const $def = (pid, name, deps, fn) => {
    main.variable(observer(name)).define(name, deps, fn).pid = pid;
  };
  const fileAttachments = new Map(["noun_test_2404407.svg"].map((name) => {
    const module_name = "@tomlarkworthy/testing";
    const {status, mime, bytes} = window.lopecode.contentSync(module_name + "/" + encodeURIComponent(name));
    const blob_url = URL.createObjectURL(new Blob([bytes], { type: mime}));
    return [name, {url: blob_url, mimeType: mime}]
  }));
  main.builtin("FileAttachment", runtime.fileAttachments(name => fileAttachments.get(name)));

  main.define("module @tomlarkworthy/reconcile-nanomorph", async () => runtime.module((await import("/@tomlarkworthy/reconcile-nanomorph.js?v=4")).default));  
  $def("_3qaziv", null, ["md","FileAttachment"], _3qaziv);  
  $def("_vu8rkc", null, ["md"], _vu8rkc);  
  $def("_1qs1dxo", "createSuite", ["pseudouuid","Inputs","reconcile","Event","html","HTMLAnchorElement","invalidation"], _1qs1dxo);  
  $def("_1wyjmez", "report", [], _1wyjmez);  
  $def("_9zzhks", null, ["md"], _9zzhks);  
  $def("_1kpnoy", "viewof suite", ["createSuite"], _1kpnoy);  
  $def("_1heh2ju", "suite", ["Generators","viewof suite"], _1heh2ju);  
  $def("_1uq54nv", null, ["md"], _1uq54nv);  
  $def("_k741y1", null, ["html","report","suite"], _k741y1);  
  $def("_1soo9dn", null, ["md"], _1soo9dn);  
  $def("_1afvpql", null, ["suite","expect"], _1afvpql);  
  $def("_taxfzz", null, ["md"], _taxfzz);  
  $def("_13mfpvz", null, ["suite","expect"], _13mfpvz);  
  $def("_htyc7x", null, ["suite","expect"], _htyc7x);  
  $def("_1kme4xu", null, ["suite"], _1kme4xu);  
  $def("_zxguss", null, ["md"], _zxguss);  
  $def("_crckvh", null, ["md"], _crckvh);  
  $def("_29vwid", null, ["suite"], _29vwid);  
  $def("_8gqknq", null, ["suite","expect"], _8gqknq);  
  $def("_3zdohv", null, ["md"], _3zdohv);  
  $def("_7l18m0", null, ["suite"], _7l18m0);  
  $def("_1vi04ll", null, ["md"], _1vi04ll);  
  $def("_1mgachg", null, ["suite"], _1mgachg);  
  $def("_1ccbnkv", null, ["md"], _1ccbnkv);  
  $def("_6sui9g", null, ["suite","expect"], _6sui9g);  
  $def("_1lcud8y", null, ["suite","expect"], _1lcud8y);  
  $def("_1qeiose", null, ["md"], _1qeiose);  
  $def("_14253ef", null, ["suite"], _14253ef);  
  $def("_a0av9p", "html", ["htl"], _a0av9p);  
  main.define("reconcile", ["module @tomlarkworthy/reconcile-nanomorph", "@variable"], (_, v) => v.import("reconcile", _));  
  $def("_18mm5jz", "pseudouuid", [], _18mm5jz);  
  $def("_giccv1", "expect", ["JEST_EXPECT_STANDALONE_VERSION"], _giccv1);  
  $def("_1t4mzlg", "JEST_EXPECT_STANDALONE_VERSION", [], _1t4mzlg);  
  $def("_b0bm89", null, ["footer"], _b0bm89);
  return main;
}

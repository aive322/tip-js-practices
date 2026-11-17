// Собственный вариант эксперимента ПР5: к примеру event-loop.js добавлен
// ещё один обработчик Promise (метка G). Запуск: node examples/event-loop-own.js
const log = (label) => console.log(label);

log("A: синхронный код");

setTimeout(() => {
  log("F: задача таймера");
}, 0);

Promise.resolve().then(() => {
  log("D: обработчик Promise");
});

async function demonstrateAwait() {
  log("B: начало async-функции");
  await null;
  log("E: продолжение после await");
}

demonstrateAwait();

// Собственный обработчик: ставится в очередь микрозадач после D и E.
Promise.resolve().then(() => {
  log("G: собственный обработчик Promise");
});

log("C: конец синхронного кода");

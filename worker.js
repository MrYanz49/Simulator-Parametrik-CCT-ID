importScripts('engine.js');
onmessage = ({data}) => {
  try {LIM = data.lim; postMessage({hasil: generate(data.o)})}
  catch (e) {postMessage({galat: String(e.message || e)})}
};

export const getApiKey = () => {
  const apiKey = process.env.TWENTY_API_KEY;

  if (!apiKey) {
    throw new Error('TWENTY_API_KEY must be set');
  }

  return apiKey;
};

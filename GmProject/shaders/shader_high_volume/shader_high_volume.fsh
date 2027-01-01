#define CPP_SAMPLE_BASE_MIP
#define NUM_CASCADES 3

varying vec2 vTexCoord;

uniform vec4 uAmbientColor;

uniform int uShadowsEnabled;
uniform vec3 uLightDirection;
uniform vec4 uLightColor;
uniform float uLightStrength;
uniform mat4 uLightMatBiasMVP[NUM_CASCADES];
uniform float uSunNear[NUM_CASCADES];
uniform float uSunFar[NUM_CASCADES];
uniform int uCascadeCount;
uniform sampler2D uDepthBuffer0;
uniform sampler2D uDepthBuffer1;
uniform sampler2D uDepthBuffer2;

#pragma shady: inline(common_util.BLUE_NOISE_SAMPLING_LIB)
#pragma shady: inline(common_volume.VOLUME_LIB)
#pragma shady: inline(common_volume.VOLUME_RAY_LIB)

float readCascade(int index, vec2 coord)
{
	if (index == 0)
		return texture2D(uDepthBuffer0, coord).r;
	else if (index == 1)
		return texture2D(uDepthBuffer1, coord).r;
	else
		return texture2D(uDepthBuffer2, coord).r;
}

float getSunVisibility(vec3 p)
{
	if (uShadowsEnabled == 0)
		return 1.0;
	
	// Use the most detailed cascade that contains the point
	for (int c = 0; c < uCascadeCount; c++)
	{
		vec4 coord = uLightMatBiasMVP[c] * vec4(p, 1.0);
		if (coord.x > 0.0 && coord.y > 0.0 && coord.x < 1.0 && coord.y < 1.0 && coord.z > 0.0 && coord.z < 1.0)
		{
			float bias = (float(c) * 2.5 + 1.0) / max(uSunFar[c] - uSunNear[c], 0.0001);
			return coord.z - bias > readCascade(c, coord.xy) ? 0.0 : 1.0;
		}
	}
	
	return 1.0;
}

void main()
{
	vec4 ray = getVolumeRay(vTexCoord);
	vec3 rayDir = ray.xyz;
	float jitter = sampleBlueNoise(vTexCoord * uScreenSize).r;
	
	vec3 sunColor = uLightColor.rgb * uLightStrength;
	float sunAngle = dot(rayDir, uLightDirection);
	float phase = getVolumePhase(sunAngle, uVolumeScattering);
	vec3 color = pow(uVolumeColor.rgb, vec3(uGamma));
	float transmittance = 1.0;
	vec3 scatter = vec3(0.0);
	float previous = 0.0;
	
	for (int i = 0; i < uVolumeSteps; i++)
	{
		// Shorter steps near the camera
		float part = (float(i) + 1.0) / float(uVolumeSteps);
		part = part * (0.25 + 0.75 * part);
		
		float next = ray.w * part;
		float size = next - previous;
		vec3 p = uCameraPosition + rayDir * (previous + size * jitter);
		previous = next;
		
		float density = getSceneDensity(p, 3);
		
		if (density > 0.0000001)
		{
			float stepTransmittance = exp(-density * size);
			vec3 light = uAmbientColor.rgb;
			
			if (uLightStrength > 0.0)
				light += sunColor * phase * getSunVisibility(p);
			
			scatter += transmittance * (1.0 - stepTransmittance) * light * color;
			transmittance *= stepTransmittance;
			
			if (transmittance < 0.005)
				break;
		}
	}
	
	gl_FragColor = vec4(scatter, transmittance);
}

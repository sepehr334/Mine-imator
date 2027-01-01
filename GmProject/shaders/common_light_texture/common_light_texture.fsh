#pragma shady: skip_compilation
void main() {}

#region LIGHT_TEXTURE_LIB
#pragma shady: macro_begin LIGHT_TEXTURE_LIB

// Picture projected by a spot light, the transform holds cosine, sine and size
vec3 getLightTexture(vec2 coord)
{
	vec2 centered = coord - vec2(0.5);
	vec2 turned = vec2(
		centered.x * uLightTextureTransform.x - centered.y * uLightTextureTransform.y,
		centered.x * uLightTextureTransform.y + centered.y * uLightTextureTransform.x);
	vec4 picture = texture2D(uLightTexture, turned / uLightTextureTransform.z + vec2(0.5));
	return picture.rgb * picture.a;
}

#pragma shady: macro_end
#endregion

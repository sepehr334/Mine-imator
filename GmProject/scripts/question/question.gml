function question(text)
{
	var answer;
	
	// The API never answers questions for the user
	if (api_running)
		return false
	
	message_set_caption("Mine-imator")
	answer = show_question(text)
	
	return answer
}
